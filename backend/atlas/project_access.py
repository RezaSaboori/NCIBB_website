import json
import re

from django.conf import settings
from django.http import JsonResponse
from django.utils.http import url_has_allowed_host_and_scheme

from apps.user_management.access import capabilities
from apps.user_management.models import AtlasAuthorBinding, AtlasProjectOwner
from apps.user_management.permission_catalog import (
    ATLAS_DELETE_OTHERS, ATLAS_EDIT_OTHERS, ATLAS_VIEW, ATLAS_WRITE_OWN,
)

from .design_metadata import project_metadata
from .project_routes import PROJECT_ID, PROJECTS, READ_METHODS, READ_POST, project_action, resource_id
from .upstream import AtlasLookupError, forward_atlas_request, read_webapi


def _error(status=403, message="شما مجوز انجام این عملیات در اطلس را ندارید."):
    return JsonResponse({"detail": message}, status=status)


def _same_origin_read(request):
    if request.headers.get("Sec-Fetch-Site") == "same-origin":
        return True
    referer = request.headers.get("Referer", "")
    return referer.startswith(f"{request.scheme}://{request.get_host()}/") and url_has_allowed_host_and_scheme(
        referer, {request.get_host()}, require_https=request.is_secure(),
    )


def _owner_binding(service_origin, user):
    return AtlasAuthorBinding.objects.filter(service_origin=service_origin, user=user).values_list(
        "atlas_user_id", flat=True,
    ).first()


def _is_owner(collection, project_id, user, service_origin, ownership):
    stored = ownership.filter(project_id=project_id).first()
    if stored is not None:
        return stored.owner_id == user.pk
    author_id = _owner_binding(service_origin, user)
    if author_id is None:
        return False
    record = read_webapi(f"{collection}/{project_id}")
    author = record.get("createdBy") if isinstance(record, dict) else None
    return isinstance(author, dict) and resource_id(author.get("id")) == author_id


def _scoped_body(request, collection, action, project_id):
    """Keep persistence IDs consistent with the authorized route."""
    if not request.body:
        if action == "edit":
            raise ValueError("Expected a design")
        return None
    payload = json.loads(request.body)
    if not isinstance(payload, dict):
        raise ValueError("Expected an object")

    if action == "create":
        for key in ("id", "createdBy", "createdDate", "modifiedBy", "modifiedDate"):
            payload.pop(key, None)
    if action == "edit":
        payload["id"] = project_id
    if collection == "cohort-characterization" and action == "edit":
        existing = read_webapi(f"{collection}/{project_id}")
        strata_ids = {row["id"] for row in (existing or {}).get("stratas", [])}
        for row in payload.get("stratas", []):
            if row.get("id") not in strata_ids:
                row.pop("id", None)
    if collection == "cohort-characterization":
        for row in payload.get("parameters", []):
            row.pop("id", None)
        if action == "create":
            for row in payload.get("stratas", []):
                row.pop("id", None)
    if collection == "feature-analysis" and isinstance(payload.get("design"), list):
        existing = read_webapi(f"{collection}/{project_id}") if action == "edit" else {}
        criteria_ids = {row["id"] for row in (existing or {}).get("design", []) if isinstance(row, dict)}
        for row in payload["design"]:
            if row.get("id") not in criteria_ids:
                row.pop("id", None)
    return json.dumps(payload, ensure_ascii=False).encode("utf-8")


def forward_project_request(request, path, user, *, test=False):
    permissions = capabilities(user)
    service_origin = settings.ATLAS_SERVICE_ORIGIN.rstrip("/")
    route = path.rstrip("/")
    collection, _, suffix = route.partition("/")
    method = request.method
    action, project_id = "read", None

    if method == "POST" and route == "conceptset/copy-annotations":
        action = "edit"
    elif method == "POST" and route == "notifications/viewed":
        if ATLAS_VIEW not in permissions:
            return _error()
    elif collection in PROJECTS:
        # HEAD may dispatch to the GET handler in Jersey.
        action, project_id = project_action("GET" if method == "HEAD" else method, collection, suffix)
    elif method not in READ_METHODS and not (method == "POST" and READ_POST.fullmatch(route)):
        return _error()

    if method == "POST" and READ_POST.fullmatch(route):
        action = "read"
    if action == "denied" or (method == "HEAD" and action != "read"):
        return _error()
    if action != "read" and method == "GET" and not _same_origin_read(request):
        return _error()
    if action == "create":
        if ATLAS_WRITE_OWN not in permissions or (project_id and ATLAS_VIEW not in permissions):
            return _error()
    elif ATLAS_VIEW not in permissions:
        # Keep Atlas startup and the vocabulary available to users with workspace access.
        if collection == "notifications":
            return JsonResponse([], safe=False)
        if collection in PROJECTS or collection in {"cohortsample", "cohortresults", "cohort", "tag", "job"}:
            return _error()

    lookup = AtlasProjectOwner.objects.filter(service_origin=service_origin, collection=collection)
    json_body = None
    try:
        if action in {"edit", "delete"}:
            override = ATLAS_DELETE_OTHERS if action == "delete" else ATLAS_EDIT_OTHERS
            if override not in permissions and ATLAS_WRITE_OWN not in permissions:
                return _error()
            if route == "conceptset/copy-annotations":
                data = json.loads(request.body)
                if not isinstance(data, dict):
                    raise ValueError("Expected an object")
                project_id = resource_id(data.get("targetConceptSetId"))
            if not project_id:
                return _error(status=400, message="Invalid Atlas project ID.")
            if override not in permissions and not _is_owner(
                collection, project_id, user, service_origin, lookup,
            ):
                return _error()

            annotation = re.fullmatch(rf"{PROJECT_ID}/annotation/({PROJECT_ID})", suffix)
            if collection == "conceptset" and action == "delete" and annotation:
                annotations = read_webapi(f"{collection}/{project_id}/annotation")
                if not any(row.get("id") == int(annotation[1]) for row in annotations or []):
                    return _error(status=404, message="Atlas annotation not found.")

        if (action == "create" and method in {"POST", "PUT"} and not project_id) or (
            action == "edit" and method == "PUT" and suffix == str(project_id)
        ):
            json_body = _scoped_body(request, collection, action, project_id)
    except AtlasLookupError:
        return _error(status=503, message="Atlas project information is temporarily unavailable.")
    except (ValueError, TypeError, AttributeError, KeyError):
        return _error(status=400, message="Invalid Atlas project data.")

    response = forward_atlas_request(request, "webapi", path, test=test, json_body=json_body)
    if not 200 <= response.status_code < 300 or collection not in PROJECTS or method == "HEAD":
        return response

    if action == "create":
        try:
            created = json.loads(response.content)
            created_id = resource_id(created.get("id")) if isinstance(created, dict) else None
        except ValueError:
            created_id = None
        if not created_id:
            return _error(status=502, message="Atlas did not return the new project ID.")
        lookup.get_or_create(project_id=created_id, defaults={
            "service_origin": service_origin, "collection": collection, "owner": user,
        })
    elif action == "delete" and suffix == str(project_id):
        lookup.filter(project_id=project_id).delete()

    if not suffix or resource_id(suffix) or action == "create" or suffix == "byTags":
        project_metadata(response, lookup, _owner_binding(service_origin, user), user, permissions)
    return response
