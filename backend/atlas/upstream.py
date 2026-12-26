from http.cookiejar import CookieJar, DefaultCookiePolicy
from pathlib import Path
from urllib.parse import quote, urlsplit

import httpx
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.http import HttpResponse, JsonResponse
from django.urls import reverse
from django.utils.cache import patch_vary_headers

from .ui_assets import ATLAS_BUNDLE_PATH, use_atlas_bundle


SERVICE_PATHS = {"ui": "/atlas/", "webapi": "/WebAPI/"}
REQUEST_HEADERS = ("Accept", "Content-Type", "Range")
RESPONSE_HEADERS = ("Content-Type", "Content-Disposition", "Content-Range", "Accept-Ranges")

def _create_client(transport=None):
    username = settings.ATLAS_SERVICE_USERNAME
    password_file = settings.ATLAS_SERVICE_PASSWORD_FILE
    auth = None
    if username or password_file:
        if not username or not password_file:
            raise ImproperlyConfigured("Set both ATLAS_SERVICE_USERNAME and ATLAS_SERVICE_PASSWORD_FILE.")
        password = Path(password_file).read_text(encoding="utf-8").rstrip("\r\n")
        if not password:
            raise ImproperlyConfigured("ATLAS_SERVICE_PASSWORD_FILE must contain a password.")
        auth = httpx.BasicAuth(username, password)

    return httpx.Client(
        base_url=settings.ATLAS_SERVICE_ORIGIN,
        auth=auth,
        timeout=100,
        trust_env=False,
        cookies=CookieJar(policy=DefaultCookiePolicy(allowed_domains=())),
        transport=transport,
    )


# Reuse connections across Atlas asset requests without retaining upstream cookies.
_client = _create_client()


def atlas_is_ready():
    try:
        return all(_client.get(path, timeout=3).is_success for path in ("/atlas/", "/WebAPI/info"))
    except httpx.RequestError:
        return False


def _redirect_path(location, service, route_prefix):
    target = urlsplit(location)
    upstream_root = SERVICE_PATHS[service]
    if target.scheme or target.netloc or not target.path.startswith(upstream_root):
        return None
    suffix = target.path.removeprefix(upstream_root)
    if not valid_path(suffix):
        return None
    mount = reverse(f"atlas:{route_prefix}{service}", kwargs={"path": ""})
    return target._replace(path=mount + suffix).geturl()


def valid_path(path):
    return not any(segment in {".", ".."} for segment in path.split("/")) and not any(
        char in path for char in ("\\", "\x00", "%")
    )


def read_webapi(path):
    try:
        response = _client.get(f"/WebAPI/{quote(path)}", timeout=10)
        if response.status_code == 404:
            return None
        response.raise_for_status()
        return response.json()
    except (httpx.HTTPError, ValueError) as error:
        raise AtlasLookupError from error


class AtlasLookupError(Exception):
    pass


def forward_atlas_request(request, service, path, *, test=False, json_body=None):
    route_prefix = "test-" if test else ""
    query = request.META.get("QUERY_STRING", "")
    headers = {name: request.headers[name] for name in REQUEST_HEADERS if name in request.headers}
    if service == "ui" and path == "images/arrow_down.png":
        path = "js/pages/pathways/components/tabs/images/arrow_down.png"
    is_bundle = service == "ui" and path == ATLAS_BUNDLE_PATH
    if is_bundle:
        headers["Accept-Encoding"] = request.headers.get("Accept-Encoding", "identity")
    content = None
    content_length = request.META.get("CONTENT_LENGTH")
    if json_body is not None:
        headers["Content-Type"] = "application/json"
        content = json_body
    elif content_length and content_length != "0":
        headers["Content-Length"] = content_length
        content = iter(lambda: request.read(64 * 1024), b"")
    elif request.method in ("POST", "PUT", "PATCH", "DELETE"):
        # Media type matching in WebAPI also applies to bodyless writes.
        headers["Content-Type"] = "application/json"
    else:
        # Django's WSGI server defaults a missing Content-Type to text/plain.
        # WebAPI rejects that media type on some endpoints, even without a body.
        headers.pop("Content-Type", None)
    try:
        url = httpx.URL(SERVICE_PATHS[service] + quote(path))
        if query:
            url = url.copy_with(query=query.encode("latin-1"))
        with _client.stream(request.method, url, headers=headers, content=content) as upstream:
            if is_bundle:
                # The Atlas image ships the bundle precompressed. Preserve its wire encoding.
                content = b"".join(upstream.iter_raw())
            else:
                content = upstream.read()
    except httpx.RequestError:
        return JsonResponse({"detail": "ATLAS is temporarily unavailable."}, status=503)

    response_headers = {name: upstream.headers[name] for name in RESPONSE_HEADERS if name in upstream.headers}
    if is_bundle and "Content-Encoding" in upstream.headers:
        response_headers["Content-Encoding"] = upstream.headers["Content-Encoding"]
    if upstream.has_redirect_location:
        location = _redirect_path(upstream.headers["Location"], service, route_prefix)
        if location is None:
            return JsonResponse({"detail": "Unexpected ATLAS redirect."}, status=502)
        response_headers["Location"] = location

    # Broadsea generates this file with WebAPI at the host root. Point the embedded
    # instance through the NCIBB gateway while keeping the standalone install intact.
    if service == "ui" and path == "js/config-local.js" and upstream.status_code == 200:
        webapi_path = reverse(f"atlas:{route_prefix}webapi", kwargs={"path": ""})
        content = content.replace(b"'/WebAPI/'", f"'{webapi_path}'".encode("ascii"))
    if service == "ui" and path in ("", "index.html") and upstream.status_code == 200:
        content = use_atlas_bundle(content)

    response = HttpResponse(content, status=upstream.status_code, headers=response_headers)
    if is_bundle:
        patch_vary_headers(response, ("Accept-Encoding",))
    return response
