import base64
import gzip
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import httpx
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from apps.user_management.models import PlatformRoleAssignment, Role

from .session import COOKIE_NAME
from .test_access import COOKIE_NAME as TEST_COOKIE_NAME
from .ui_assets import ATLAS_BUNDLE_PATH
from .upstream import _create_client


class AtlasGatewayTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="atlas-check", email="atlas-check@example.test", password="test-password",
        )
        PlatformRoleAssignment.objects.create(user=self.user, role=Role.objects.get(scope="platform", code="user"))
        self.client = APIClient()

    def open_session(self):
        return self.client.post(
            "/api/atlas/session/",
            HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(self.user)}",
        )

    def test_named_test_access_matches_signed_in_atlas(self):
        result_path = "/WebAPI/pathway-analysis/generation/127/result"
        result = {
            "pathwayGroups": [{
                "targetCohortCount": 84,
                "totalPathwaysCount": 84,
                "pathways": [{"path": "1-2", "personCount": 83}, {"path": "3", "personCount": 1}],
            }],
        }

        def service(request):
            return httpx.Response(200, json=result if request.url.path == result_path else {"ready": True})

        tester = get_user_model().objects.create_user(
            username="atlas-test", email="atlas-test@example.test", first_name="Atlas", last_name="Test",
        )
        role = Role.objects.get(scope="platform", code="user")
        PlatformRoleAssignment.objects.create(user=tester, role=role)
        test_client = APIClient()
        with httpx.Client(base_url="http://atlas.test", transport=httpx.MockTransport(service)) as client, patch(
            "atlas.upstream._client", client,
        ), override_settings(
            ATLAS_TEST_USER_ID=tester.pk, ATLAS_TEST_PASSKEY_HASH=make_password("fixture-passkey"),
        ):
            canonical_url = f"/api/atlas{result_path}"
            test_url = f"/api/atlas/test{result_path}"
            session_url = "/api/atlas/test/session/"
            test_client.cookies["ncibb_atlas_test_session"] = "previous-guest-session"
            self.assertEqual(test_client.get(session_url).json(), {"url": None})
            self.assertEqual(test_client.get(test_url).status_code, 403)
            self.assertEqual(test_client.post(session_url, {"passkey": "wrong"}, format="json").status_code, 403)
            unlock = test_client.post(session_url, {"passkey": "fixture-passkey"}, format="json")
            self.assertEqual(unlock.json(), {"url": "/api/atlas/test/ui/"})
            self.assertEqual(unlock.cookies[TEST_COOKIE_NAME]["path"], "/api/atlas/test/")
            self.assertTrue(unlock.cookies[TEST_COOKIE_NAME]["httponly"])
            self.assertEqual(test_client.get(canonical_url).status_code, 403)
            self.assertEqual(test_client.get("/api/auth/profile/me/").status_code, 401)

            self.assertEqual(self.open_session().status_code, 200)
            tester_result = test_client.get(test_url)
            admin_result = self.client.get(canonical_url)
            self.assertEqual(tester_result.status_code, 200)
            self.assertEqual(admin_result.status_code, 200)
            self.assertEqual(tester_result.json(), result)
            self.assertEqual(tester_result.content, admin_result.content)
            with override_settings(ATLAS_TEST_PASSKEY_HASH=make_password("new-fixture-passkey")):
                self.assertEqual(test_client.get(test_url).status_code, 403)
            tester.platform_roles.all().delete()
            self.assertEqual(test_client.get(test_url).status_code, 403)

    def test_signed_in_session_and_fixed_service_routes(self):
        requests = []

        def service(request):
            requests.append(request)
            if request.url.path == "/atlas/js/config-local.js":
                return httpx.Response(200, text="var api = location.origin + '/WebAPI/';")
            return httpx.Response(200, json={"ready": True})

        with httpx.Client(base_url="http://atlas.test", transport=httpx.MockTransport(service)) as client, patch(
            "atlas.upstream._client", client,
        ):
            self.assertEqual(self.client.post("/api/atlas/session/").status_code, 401)
            self.assertEqual(self.client.get("/api/atlas/ui/").status_code, 403)
            self.assertEqual(self.client.get("/api/atlas/WebAPI/info").status_code, 403)
            session = self.open_session()
            self.assertEqual(session.json(), {"url": "/api/atlas/ui/"})
            cookie = session.cookies[COOKIE_NAME]
            self.assertTrue(cookie["httponly"])
            self.assertEqual(cookie["samesite"], "Strict")
            self.assertEqual(cookie["path"], "/api/atlas/")
            ui = self.client.get("/api/atlas/ui/js/config-local.js", HTTP_AUTHORIZATION="Bearer private")
            self.assertContains(ui, "'/api/atlas/WebAPI/'")
            self.assertEqual(ui.headers["X-Frame-Options"], "SAMEORIGIN")
            self.assertEqual(self.client.post("/api/atlas/WebAPI/vocabulary/search/").status_code, 403)
            self.assertEqual(self.client.post(
                "/api/atlas/WebAPI/vocabulary/search/", HTTP_ORIGIN="https://another.example",
            ).status_code, 403)
            result = self.client.post(
                "/api/atlas/WebAPI/vocabulary/search/?x=a%2Bb", {"id": 5}, format="json", HTTP_ORIGIN="http://testserver",
            )
            self.assertEqual(result.status_code, 200)
            self.assertEqual(requests[-1].url.path, "/WebAPI/vocabulary/search/")
            self.assertEqual(requests[-1].url.query, b"x=a%2Bb")
            self.assertEqual(requests[-1].content, b'{"id":5}')
            self.assertEqual(requests[-1].headers["Content-Type"], "application/json")
            for request in requests:
                self.assertNotIn("Cookie", request.headers)
                self.assertNotIn("Authorization", request.headers)
            self.user.is_active = False
            self.user.save(update_fields=["is_active"])
            self.assertEqual(self.client.get("/api/atlas/WebAPI/info").status_code, 403)

    def test_bodyless_list_drops_wsgi_content_type(self):
        def service(request):
            if request.url.path == "/WebAPI/cohort-characterization":
                self.assertEqual(request.url.params["size"], "10000")
                self.assertNotIn("Content-Type", request.headers)
                return httpx.Response(200, json={"content": [], "totalElements": 0})
            return httpx.Response(200, json={"ready": True})

        with httpx.Client(base_url="http://atlas.test", transport=httpx.MockTransport(service)) as client, patch(
            "atlas.upstream._client", client,
        ):
            self.assertEqual(self.open_session().status_code, 200)
            response = self.client.get(
                "/api/atlas/WebAPI/cohort-characterization?size=10000",
                CONTENT_TYPE="text/plain",
            )
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), {"content": [], "totalElements": 0})

    @patch("atlas.views.atlas_is_ready", return_value=False)
    def test_unavailable_atlas_does_not_issue_cookie(self, _ready):
        response = self.open_session()
        self.assertEqual(response.status_code, 503)
        self.assertNotIn(COOKIE_NAME, response.cookies)

    def test_upstream_authenticates_readiness_and_proxy_requests(self):
        requests = []
        expected_auth = "Basic " + base64.b64encode(b"rhi:test-atlas-password").decode("ascii")

        def service(request):
            requests.append(request.url.path)
            self.assertEqual(request.headers["Authorization"], expected_auth)
            self.assertNotIn("Cookie", request.headers)
            return httpx.Response(200, json={"sourceKey": "RHI"})

        with TemporaryDirectory() as directory:
            password_file = Path(directory) / "atlas-password"
            password_file.write_text("test-atlas-password\n", encoding="utf-8")
            with override_settings(
                ATLAS_SERVICE_ORIGIN="http://atlas.test",
                ATLAS_SERVICE_USERNAME="rhi",
                ATLAS_SERVICE_PASSWORD_FILE=password_file,
            ), _create_client(transport=httpx.MockTransport(service)) as client, patch(
                "atlas.upstream._client", client,
            ):
                self.assertEqual(self.open_session().status_code, 200)
                response = self.client.get(
                    "/api/atlas/WebAPI/source/RHI",
                    HTTP_AUTHORIZATION="Bearer private",
                )
                self.assertEqual(response.json(), {"sourceKey": "RHI"})
                self.assertNotIn("Authorization", response.headers)

        self.assertEqual(requests, ["/atlas/", "/WebAPI/info", "/WebAPI/source/RHI"])

    def test_ui_uses_the_precompressed_bundle_with_private_caching(self):
        compressed = gzip.compress(b"atlas javascript")
        html = (
            '<script data-main="js/main" src="js/require.js"></script>'
            '<!-- <script data-main="js/assets/bundle/bundle" src="js/require.js"></script>-->'
        )

        def service(request):
            if request.url.path == f"/atlas/{ATLAS_BUNDLE_PATH}":
                self.assertEqual(request.headers["Accept-Encoding"], "gzip")
                return httpx.Response(
                    200, headers={"Content-Encoding": "gzip"}, stream=httpx.ByteStream(compressed),
                )
            return httpx.Response(200, text=html)

        with httpx.Client(base_url="http://atlas.test", transport=httpx.MockTransport(service)) as client, patch(
            "atlas.upstream._client", client,
        ):
            bundle_url = f"/api/atlas/ui/{ATLAS_BUNDLE_PATH}"
            guest = self.client.get(bundle_url)
            self.assertEqual(guest.status_code, 403)
            self.assertIn("no-store", guest.headers["Cache-Control"])

            self.assertEqual(self.open_session().status_code, 200)
            page = self.client.get("/api/atlas/ui/")
            self.assertContains(page, '<script data-main="js/assets/bundle/bundle" src="js/require.js"></script>')
            self.assertNotContains(page, 'data-main="js/main"')
            self.assertIn("no-store", page.headers["Cache-Control"])

            bundle = self.client.get(bundle_url, HTTP_ACCEPT_ENCODING="gzip")
            self.assertEqual(bundle.content, compressed)
            self.assertEqual(bundle.headers["Content-Encoding"], "gzip")
            self.assertIn("Accept-Encoding", bundle.headers["Vary"])
            self.assertIn("private", bundle.headers["Cache-Control"])
            self.assertNotIn("no-store", bundle.headers["Cache-Control"])
