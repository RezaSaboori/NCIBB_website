from django.http import HttpResponseNotAllowed, JsonResponse
from django.urls import reverse
from django.utils.cache import add_never_cache_headers, patch_cache_control
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_exempt
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.authentication import JWTAuthentication

from apps.user_management.access import has_capability
from apps.user_management.permission_catalog import ATLAS

from .project_access import forward_project_request
from .session import get_atlas_user, set_atlas_session
from .test_access import get_atlas_test_user
from .ui_assets import ATLAS_BUNDLE_PATH
from .upstream import atlas_is_ready, forward_atlas_request, valid_path


@never_cache
@api_view(["POST"])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def session(request):
    if not has_capability(request.user, ATLAS):
        return Response({"detail": "دسترسی به اطلس مجاز نیست."}, status=403)
    if not atlas_is_ready():
        return Response({"detail": "اطلس موقتاً در دسترس نیست."}, status=503)
    response = Response({"url": reverse("atlas:ui", kwargs={"path": ""})})
    set_atlas_session(request, response)
    return response


@csrf_exempt
def proxy(request, path, service, test=False):
    response = _proxy(request, path, service, test=test)
    if service == "ui" and path == ATLAS_BUNDLE_PATH and response.status_code == 200:
        patch_cache_control(response, private=True, max_age=300)
    else:
        add_never_cache_headers(response)
    return response


def _proxy(request, path, service, *, test):
    get_user = get_atlas_test_user if test else get_atlas_user
    user = get_user(request) if valid_path(path) else None
    if user is None:
        return JsonResponse({"detail": "ATLAS access denied."}, status=403)

    read_methods = ("GET", "HEAD")
    allowed_methods = read_methods if service == "ui" else (*read_methods, "POST", "PUT", "PATCH", "DELETE")
    if request.method not in allowed_methods:
        return HttpResponseNotAllowed(allowed_methods)

    # The iframe uses a cookie, so writes must come from the NCIBB origin.
    if request.headers.get("Sec-Fetch-Site") not in (None, "same-origin", "none"):
        return JsonResponse({"detail": "ATLAS access denied."}, status=403)
    if request.method not in read_methods:
        origin = f"{request.scheme}://{request.get_host()}"
        if request.headers.get("Origin") != origin:
            return JsonResponse({"detail": "ATLAS access denied."}, status=403)

    if service == "webapi":
        if ";" in path or "//" in path or path.startswith("/") or any(ord(char) < 32 for char in path):
            return JsonResponse({"detail": "Invalid Atlas request path."}, status=400)
        response = forward_project_request(request, path, user, test=test)
    else:
        response = forward_atlas_request(request, service, path, test=test)
    if service == "ui":
        response.headers["X-Frame-Options"] = "SAMEORIGIN"
        response.headers["Content-Security-Policy"] = "frame-ancestors 'self'"
    else:
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'; sandbox"
    return response
