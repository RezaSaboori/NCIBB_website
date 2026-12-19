from itertools import islice

from django.db import migrations


def preserve_existing_access(apps, schema_editor):
    alias = schema_editor.connection.alias
    role = apps.get_model("user_management", "Role").objects.using(alias).get(scope="platform", code="user")
    Assignment = apps.get_model("user_management", "PlatformRoleAssignment")
    User = Assignment._meta.get_field("user").remote_field.model
    user_ids = User.objects.using(alias).order_by("pk").values_list("pk", flat=True).iterator(chunk_size=1000)
    while batch := list(islice(user_ids, 1000)):
        Assignment.objects.using(alias).bulk_create(
            [Assignment(user_id=user_id, role_id=role.pk) for user_id in batch],
            ignore_conflicts=True,
        )


class Migration(migrations.Migration):
    dependencies = [("user_management", "0003_expand_role_capabilities")]

    operations = [migrations.RunPython(preserve_existing_access, migrations.RunPython.noop)]
