from django.db import migrations


LEGACY = "profile.database_reports"
REPORTS = {"profile.dqd", "profile.achilles", "profile.ares"}


def split_report_access(apps, schema_editor):
    roles = apps.get_model("user_management", "Role").objects.using(schema_editor.connection.alias)
    for role in roles.filter(scope="platform"):
        permissions = set(role.capabilities)
        if LEGACY in permissions:
            role.capabilities = sorted((permissions - {LEGACY}) | REPORTS)
            role.save(update_fields=["capabilities"])


def merge_report_access(apps, schema_editor):
    roles = apps.get_model("user_management", "Role").objects.using(schema_editor.connection.alias)
    for role in roles.filter(scope="platform"):
        permissions = set(role.capabilities)
        if permissions & REPORTS:
            legacy = {LEGACY} if REPORTS <= permissions else set()
            role.capabilities = sorted((permissions - REPORTS) | legacy)
            role.save(update_fields=["capabilities"])


class Migration(migrations.Migration):
    dependencies = [("user_management", "0006_atlas_project_access")]
    operations = [migrations.RunPython(split_report_access, merge_report_access)]
