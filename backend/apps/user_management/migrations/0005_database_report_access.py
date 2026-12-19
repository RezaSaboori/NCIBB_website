from django.db import migrations


PERMISSION = "profile.database_reports"


def grant_report_access(apps, schema_editor):
    roles = apps.get_model("user_management", "Role").objects.using(schema_editor.connection.alias)
    for role in roles.filter(scope="platform", code__in=("admin", "support"), builtin=True):
        role.capabilities = sorted(set(role.capabilities) | {PERMISSION})
        role.save(update_fields=["capabilities"])


def revoke_report_access(apps, schema_editor):
    roles = apps.get_model("user_management", "Role").objects.using(schema_editor.connection.alias)
    for role in roles.filter(scope="platform"):
        if PERMISSION in role.capabilities:
            role.capabilities = [permission for permission in role.capabilities if permission != PERMISSION]
            role.save(update_fields=["capabilities"])


class Migration(migrations.Migration):
    dependencies = [("user_management", "0004_explicit_user_role_assignments")]
    operations = [migrations.RunPython(grant_report_access, revoke_report_access)]
