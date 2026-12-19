from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.user_management.access import audit, lock_platform_access_changes
from apps.user_management.models import PlatformRoleAssignment
from apps.user_management.permission_catalog import ADMIN


class Command(BaseCommand):
    help = "Grant platform admin access to an active account verified by the database operator."

    def add_arguments(self, parser):
        parser.add_argument("--email", required=True)

    @transaction.atomic
    def handle(self, *args, **options):
        role = lock_platform_access_changes()
        user = get_user_model().objects.filter(email=options["email"], is_active=True).first()
        if not user:
            raise CommandError("Active account not found.")
        if ADMIN not in role.capabilities:
            before = role.capabilities
            role.capabilities = sorted({*before, ADMIN})
            role.save(update_fields=["capabilities"])
            audit(None, "role_updated", role=role.code, scope=role.scope,
                  before={"capabilities": before}, after={"capabilities": role.capabilities})
        _, created = PlatformRoleAssignment.objects.get_or_create(user=user, role=role)
        if created:
            audit(None, "admin_bootstrapped", subject=user)
        self.stdout.write(self.style.SUCCESS(f"Platform admin access is active for user ID {user.pk}."))
