import json

from apps.user_management.permission_catalog import ATLAS_EDIT_OTHERS, ATLAS_WRITE_OWN

from .project_routes import resource_id


def project_metadata(response, ownership, atlas_author_id, user, permissions):
    try:
        payload = json.loads(response.content)
    except (ValueError, UnicodeError):
        return

    if isinstance(payload, dict) and isinstance(payload.get("content"), list):
        records = payload["content"]
    else:
        records = payload if isinstance(payload, list) else [payload]

    designs = {}
    for record in records:
        if isinstance(record, dict) and "name" in record and (project_id := resource_id(record.get("id"))):
            designs[project_id] = record
    if not designs:
        return

    owners = {
        row.project_id: row.owner
        for row in ownership.filter(project_id__in=designs).select_related("owner")
    }
    for project_id, record in designs.items():
        author = record.get("createdBy")
        if project_id in owners:
            owner = owners[project_id]
            own = owner == user
            if owner:
                record["createdBy"] = {"name": owner.get_full_name() or owner.username}
        else:
            own = (
                atlas_author_id is not None
                and isinstance(author, dict)
                and resource_id(author.get("id")) == atlas_author_id
            )
        if not record.get("createdBy"):
            record["createdBy"] = {"name": "Anonymous"}
        record["hasWriteAccess"] = ATLAS_EDIT_OTHERS in permissions or own and ATLAS_WRITE_OWN in permissions
    response.content = json.dumps(payload, ensure_ascii=False).encode("utf-8")
