import base64
import hashlib
from unittest import skipUnless
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from apps.user_management.models import PlatformRoleAssignment, Role


@skipUnless(settings.ATLAS_OIDC_CLIENT_ID, "Atlas OIDC is disabled.")
class AtlasOIDCCheck(TestCase):
    def test_native_identity_claims(self):
        from oauth2_provider.models import get_application_model

        client = APIClient()
        user = get_user_model().objects.create_user(
            username="cohort-author", email="cohort@example.test", first_name="Cohort", last_name="Author",
            last_login=timezone.now(),
        )
        PlatformRoleAssignment.objects.create(user=user, role=Role.objects.get(scope="platform", code="user"))
        application = get_application_model()
        application.objects.create(
            client_id=settings.ATLAS_OIDC_CLIENT_ID, client_secret="ephemeral-test-secret", client_type=application.CLIENT_CONFIDENTIAL,
            authorization_grant_type=application.GRANT_AUTHORIZATION_CODE,
            algorithm=application.RS256_ALGORITHM, skip_authorization=True,
            redirect_uris="https://atlas.example.test/callback",
        )
        base = "/api/atlas/identity/"
        discovery = client.get(base + ".well-known/openid-configuration")
        self.assertEqual(discovery.status_code, 200)
        self.assertEqual(discovery.json()["issuer"], settings.OAUTH2_PROVIDER["OIDC_ISS_ENDPOINT"])
        self.assertEqual(client.get(base + ".well-known/jwks.json").status_code, 200)
        verifier = "A" * 43
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
        authorize = {
            "client_id": settings.ATLAS_OIDC_CLIENT_ID, "response_type": "code", "scope": "openid profile", "state": "test-state",
            "nonce": "test-nonce", "redirect_uri": "https://atlas.example.test/callback",
            "code_challenge": challenge, "code_challenge_method": "S256",
        }
        self.assertEqual(client.get(base + "authorize/", authorize).status_code, 403)
        with patch("atlas.views.atlas_is_ready", return_value=True):
            session = client.post("/api/atlas/session/", HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(user)}")
        self.assertEqual(session.status_code, 200)
        approval = client.get(base + "authorize/", authorize)
        self.assertEqual(approval.status_code, 302)
        code = parse_qs(urlsplit(approval["Location"]).query)["code"][0]
        token = client.post(base + "token/", {
            "client_id": settings.ATLAS_OIDC_CLIENT_ID, "client_secret": "ephemeral-test-secret", "grant_type": "authorization_code",
            "code": code, "redirect_uri": authorize["redirect_uri"], "code_verifier": verifier,
        })
        self.assertEqual(token.status_code, 200)
        self.assertIn("id_token", token.json())
        headers = {"HTTP_AUTHORIZATION": "Bearer " + token.json()["access_token"]}
        info = client.get(base + "userinfo/", **headers)
        self.assertEqual(info.json(), {"sub": str(user.pk), "name": "Cohort Author"})
        user.is_active = False
        user.save(update_fields=["is_active"])
        self.assertEqual(client.get(base + "authorize/", authorize).status_code, 403)
        self.assertEqual(client.get(base + "userinfo/", **headers).status_code, 401)
