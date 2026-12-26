from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from apps.user_management.models import PlatformRoleAssignment, Role
from apps.user_management.permission_catalog import DATABASE_REPORTS

from .session import COOKIE_NAME


ROOT = "/api/database-reports/"


class DatabaseReportsAccessTests(TestCase):
    def account(self, role_code):
        user = get_user_model().objects.create_user(
            username=role_code, email=f"{role_code}@example.test",
        )
        assignment = PlatformRoleAssignment.objects.create(
            user=user, role=Role.objects.get(scope="platform", code=role_code),
        )
        return user, assignment

    def open_session(self, client, user):
        return client.post(f"{ROOT}session/", HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(user)}")

    def test_default_roles_and_direct_access(self):
        client = APIClient()
        self.assertEqual(client.post(f"{ROOT}session/").status_code, 401)
        self.assertEqual(client.get(f"{ROOT}authorize/").status_code, 403)
        self.assertEqual(client.get(f"{ROOT}ares/data/index.json").status_code, 403)
        user, _ = self.account("user")
        self.assertEqual(self.open_session(client, user).status_code, 403)

        for role in ("support", "admin"):
            with self.subTest(role=role):
                client = APIClient()
                user, _ = self.account(role)
                response = self.open_session(client, user)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(
                    response.json(),
                    {name: f"{ROOT}{name}/" for name in ("ares", "dqd", "achilles")},
                )
                cookie = response.cookies[COOKIE_NAME]
                self.assertTrue(cookie["httponly"])
                self.assertEqual(cookie["samesite"], "Strict")
                self.assertEqual(cookie["path"], ROOT)
                self.assertEqual(client.get(f"{ROOT}authorize/").status_code, 204)
                self.assertEqual(
                    client.get(f"{ROOT}authorize/", HTTP_SEC_FETCH_SITE="same-site").status_code, 403,
                )

    def test_role_revocation_denies_existing_report_session(self):
        client = APIClient()
        user, assignment = self.account("support")
        self.assertEqual(self.open_session(client, user).status_code, 200)
        assignment.delete()
        self.assertEqual(client.get(f"{ROOT}authorize/").status_code, 403)
        self.assertEqual(client.get(f"{ROOT}ares/data/index.json").status_code, 403)

    def test_dashboard_permissions_are_independent(self):
        user, assignment = self.account("user")
        role = assignment.role
        client = APIClient()

        for allowed, permission in DATABASE_REPORTS.items():
            with self.subTest(allowed=allowed):
                role.capabilities = [permission]
                role.save(update_fields=["capabilities"])
                response = self.open_session(client, user)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json(), {allowed: f"{ROOT}{allowed}/"})
                for report in DATABASE_REPORTS:
                    self.assertEqual(
                        client.get(f"{ROOT}authorize/{report}/").status_code,
                        204 if report == allowed else 403,
                    )
                self.assertEqual(client.get(f"{ROOT}authorize/").status_code, 403)
                if allowed != "ares":
                    self.assertEqual(client.get(f"{ROOT}ares/data/index.json").status_code, 403)
                role.capabilities = []
                role.save(update_fields=["capabilities"])
                self.assertEqual(client.get(f"{ROOT}authorize/{allowed}/").status_code, 403)
