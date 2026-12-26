import json
from unittest.mock import patch

import httpx
from django.contrib.auth import get_user_model
from django.conf import settings
from django.core import signing
from django.test import TestCase
from rest_framework.test import APIClient

from apps.user_management.models import AtlasAuthorBinding, AtlasProjectOwner, PlatformRoleAssignment, Role
from apps.user_management.permission_catalog import ATLAS, ATLAS_DELETE_OTHERS, ATLAS_EDIT_OTHERS, ATLAS_VIEW

from .project_routes import PROJECTS
from .session import COOKIE_NAME


class AtlasProjectPermissionTests(TestCase):
    def setUp(self):
        self.base = "/api/atlas/WebAPI"
        self.origin = settings.ATLAS_SERVICE_ORIGIN.rstrip("/")
        self.writer = Role.objects.get(scope="platform", code="user")
        self.owner, self.owner_client = self.account("owner", self.writer)
        self.peer, self.peer_client = self.account("peer", self.writer)
        AtlasAuthorBinding.objects.create(service_origin=self.origin, atlas_user_id=71, user=self.owner)
        self.atlas_projects = {2: {"id": 2, "name": "Legacy pathway", "createdBy": {"id": 71, "name": "Owner"}}}
        self.writes = []
        upstream = httpx.Client(base_url="http://atlas.test", transport=httpx.MockTransport(self.service))
        self.addCleanup(upstream.close)
        mock = patch("atlas.upstream._client", upstream)
        mock.start()
        self.addCleanup(mock.stop)

    def account(self, username, role):
        user = get_user_model().objects.create_user(username=username, email=f"{username}@example.test")
        PlatformRoleAssignment.objects.create(user=user, role=role)
        client = APIClient(HTTP_ORIGIN="http://testserver", HTTP_SEC_FETCH_SITE="same-origin")
        client.cookies[COOKIE_NAME] = signing.dumps(user.pk, salt=COOKIE_NAME)
        return user, client

    def service(self, request):
        path = request.url.path.removeprefix("/WebAPI/")
        if request.method == "GET":
            project_id = int(path.rsplit("/", 1)[-1])
            return httpx.Response(200, json=self.atlas_projects[project_id])
        self.writes.append((request.method, path))
        if request.method == "DELETE":
            self.assertEqual(request.headers["Content-Type"], "application/json")
            self.assertEqual(request.content, b"")
            return httpx.Response(204)
        data = json.loads(request.content)
        project_id = 3 if request.method == "POST" else int(path.rsplit("/", 1)[-1])
        if request.method == "PUT":
            self.assertEqual(data["id"], project_id)
        else:
            self.assertNotIn("id", data)
            self.assertNotIn("createdBy", data)
        self.atlas_projects[project_id] = {"id": project_id, "name": data["name"]}
        return httpx.Response(200, json=self.atlas_projects[project_id])

    def test_existing_author_and_new_project_use_verified_ownership(self):
        path = f"{self.base}/pathway-analysis"
        self.assertFalse(self.peer_client.get(f"{path}/2").json()["hasWriteAccess"])
        self.assertTrue(self.owner_client.get(f"{path}/2").json()["hasWriteAccess"])
        self.assertEqual(self.peer_client.delete(f"{path}/2", CONTENT_TYPE="text/plain").status_code, 403)

        created = self.owner_client.post(path, {"id": 2, "name": "New", "createdBy": {"id": 71}}, format="json")
        self.assertEqual(created.json()["createdBy"]["name"], self.owner.username)
        self.assertEqual(AtlasProjectOwner.objects.get(project_id=3).owner, self.owner)
        self.assertEqual(self.peer_client.put(f"{path}/3", {"name": "Peer edit"}, format="json").status_code, 403)
        self.assertEqual(self.owner_client.put(f"{path}/3", {"id": 2, "name": "Edit"}, format="json").status_code, 200)
        self.assertEqual(self.owner_client.delete(f"{path}/3", CONTENT_TYPE="text/plain").status_code, 204)
        self.assertFalse(AtlasProjectOwner.objects.filter(project_id=3).exists())
        self.assertEqual(self.owner_client.delete(f"{path}/2", CONTENT_TYPE="text/plain").status_code, 204)

    def test_roles_can_delegate_edit_and_delete_independently(self):
        role = Role.objects.create(scope="platform", code="reviewer", capabilities=[ATLAS, ATLAS_VIEW])
        _, client = self.account("reviewer", role)
        path = f"{self.base}/pathway-analysis/2"
        self.assertEqual(client.get(path).status_code, 200)
        self.assertEqual(client.post(f"{self.base}/pathway-analysis", {"name": "New"}, format="json").status_code, 403)
        self.assertEqual(client.put(path, {"name": "Edit"}, format="json").status_code, 403)
        self.assertEqual(client.delete(path).status_code, 403)

        role.capabilities = [ATLAS, ATLAS_VIEW, ATLAS_EDIT_OTHERS]
        role.save(update_fields=["capabilities"])
        self.assertEqual(client.put(path, {"name": "Edit"}, format="json").status_code, 200)
        self.assertEqual(client.delete(path).status_code, 403)

        role.capabilities = [ATLAS, ATLAS_VIEW, ATLAS_DELETE_OTHERS]
        role.save(update_fields=["capabilities"])
        self.assertEqual(client.put(path, {"name": "Edit"}, format="json").status_code, 403)
        self.assertEqual(client.delete(path).status_code, 204)

    def test_every_design_collection_checks_ownership(self):
        for collection in sorted(PROJECTS):
            with self.subTest(collection=collection):
                path = f"{self.base}/{collection}/2"
                self.assertEqual(self.peer_client.put(path, {"name": "Edit"}, format="json").status_code, 403)
                self.assertEqual(self.peer_client.delete(path).status_code, 403)
                self.assertEqual(self.owner_client.put(path, {"name": "Edit"}, format="json").status_code, 200)
                self.atlas_projects[2]["createdBy"] = {"id": 71, "name": "Owner"}
                self.assertEqual(self.owner_client.delete(path).status_code, 204)

    def test_legacy_copy_and_unrecognized_writes_require_permission(self):
        reader = Role.objects.create(scope="platform", code="viewer", capabilities=[ATLAS, ATLAS_VIEW])
        _, client = self.account("viewer", reader)
        for suffix in ("2/copy", "02/copy"):
            self.assertEqual(client.get(f"{self.base}/cohortdefinition/{suffix}").status_code, 403)
        self.assertEqual(self.owner_client.head(f"{self.base}/cohortdefinition/2/copy").status_code, 403)
        self.assertEqual(self.owner_client.post(f"{self.base}/tag/multiAssign", {}, format="json").status_code, 403)
        self.assertEqual(self.writes, [])
