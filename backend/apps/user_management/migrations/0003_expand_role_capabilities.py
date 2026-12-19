from django.db import migrations


def preserve_existing_access(apps, schema_editor):
    roles = apps.get_model("user_management", "Role").objects.using(schema_editor.connection.alias)
    for code, permissions in (
        ("user", ["profile.atlas", "profile.learning", "profile.projects"]),
        ("admin", ["platform.admin", "users.manage", "groups.adjust_wallet"]),
    ):
        role = roles.get(scope="platform", code=code)
        role.capabilities = sorted(set(role.capabilities) | set(permissions))
        role.save(update_fields=["capabilities"])


class Migration(migrations.Migration):
    dependencies = [("user_management", "0002_seed_access")]

    operations = [migrations.RunPython(preserve_existing_access, migrations.RunPython.noop)]
