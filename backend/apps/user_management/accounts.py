from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Func, IntegerField, Q
from django.shortcuts import get_object_or_404
from django.utils.cache import add_never_cache_headers
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import SAFE_METHODS
from rest_framework.response import Response

from credits.models import CreditTransaction
from credits.serializers import AdjustmentSerializer, CreditTransactionSerializer
from credits.services import CreditError, adjust_balance
from credits.views import credit_error, wallet_summary
from datasaz.models import DatasazProject
from messaging.models import MessageThread, ThreadMessage
from messaging.serializers import MessageThreadSerializer, ThreadMessageSerializer
from projects.models import Project

from .access import (
    CanManageUsers, IsPlatformAdmin, active_platform_administrators, audit, has_capability,
    is_admin, lock_platform_access_changes, platform_role_ids_with,
)
from .permission_catalog import ADMIN, PERMISSIONS, USERS
from .models import AuditEvent, PlatformRoleAssignment, Role
from .serializers import AccountAccessSerializer, AuditSerializer, RoleSerializer, UserDirectorySerializer

User = get_user_model()


class LastAdministratorRequired(ValidationError):
    default_detail = {
        "code": "last_platform_administrator",
        "detail": "At least one active platform administrator is required.",
    }


def directory():
    return User.objects.select_related("credits").prefetch_related(
        "platform_roles__role", "group_memberships__group", "group_memberships__roles",
    ).order_by("-created_at", "-pk")


class UserManagementView(generics.GenericAPIView):
    permission_classes = [CanManageUsers]

    def paginate(self, items, serializer_class, **context):
        page = self.paginate_queryset(items)
        serializer = serializer_class(page, many=True, context={**self.get_serializer_context(), **context})
        return self.get_paginated_response(serializer.data)


class UsersView(generics.ListAPIView):
    permission_classes = [CanManageUsers]
    serializer_class = UserDirectorySerializer
    search_fields = ("username", "email", "first_name", "last_name")
    filterset_fields = ("is_active", "is_email_verified")
    ordering_fields = ("created_at", "last_login", "username")

    def get_queryset(self):
        queryset = directory()
        role = self.request.query_params.get("role")
        if role:
            assigned = Q(platform_roles__role__scope=Role.Scope.PLATFORM, platform_roles__role__code=role)
            if role == "admin":
                assigned |= Q(is_superuser=True)
            queryset = queryset.filter(assigned).distinct()
        return queryset


class UserDetailView(UserManagementView):
    def get(self, request, pk):
        user = get_object_or_404(directory(), pk=pk)
        data = UserDirectorySerializer(user).data
        profile = getattr(user, "profile", None)
        data["profile"] = {
            "job_title": profile.job_title if profile else "",
            "company": profile.company if profile else "",
            "department": profile.department if profile else "",
        }
        data["wallet"] = wallet_summary(user, include_groups=False)
        data["balance"] = data["wallet"]["balance"]
        response = Response(data)
        add_never_cache_headers(response)
        return response


class UserAccessView(UserManagementView):
    permission_classes = [CanManageUsers, IsPlatformAdmin]

    @transaction.atomic
    def patch(self, request, pk):
        serializer = AccountAccessSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        lock_platform_access_changes()
        actor = User.objects.get(pk=request.user.pk)
        if not (is_admin(actor) and has_capability(actor, USERS)):
            raise PermissionDenied()
        user = get_object_or_404(User.objects.select_for_update(), pk=pk)
        assignments = PlatformRoleAssignment.objects.filter(user=user)
        old_roles = set(assignments.values_list("role_id", flat=True))
        new_roles = {role.pk for role in values["roles"]} if "roles" in values else old_roles
        active = values.get("is_active", user.is_active)
        if user.is_superuser and not actor.is_superuser:
            raise PermissionDenied()
        retains_admin = active and (user.is_superuser or new_roles.intersection(platform_role_ids_with(ADMIN)))
        if is_admin(user) and not retains_admin and not active_platform_administrators().exclude(pk=user.pk).exists():
            raise LastAdministratorRequired()
        if new_roles != old_roles:
            assignments.exclude(role_id__in=new_roles).delete()
            PlatformRoleAssignment.objects.bulk_create([
                PlatformRoleAssignment(user=user, role_id=role_id) for role_id in new_roles - old_roles
            ])
            audit(actor, "roles_changed", subject=user, before=sorted(old_roles), after=sorted(new_roles))
        if active != user.is_active:
            user.is_active = active
            user.save(update_fields=["is_active", "updated_at"])
            audit(actor, "account_status_changed", subject=user, active=active)
        return Response(UserDirectorySerializer(directory().get(pk=pk)).data)


class UserProjectsView(UserManagementView):
    def get(self, request, pk):
        user = get_object_or_404(User, pk=pk)
        from django.db.models import CharField, F, Value

        datasaz = DatasazProject.objects.filter(owner=user).order_by().annotate(
            service=Value("datasaz", output_field=CharField()),
        ).values("pk", "name", "status", "service", "updated_at")
        other = Project.objects.filter(owner=user).order_by().annotate(
            name=F("title"), service=Value("project", output_field=CharField()),
        ).values("pk", "name", "status", "service", "updated_at")
        page = self.paginate_queryset(datasaz.union(other, all=True).order_by("-updated_at", "service", "pk"))
        return self.get_paginated_response(page)


class UserConversationsView(UserManagementView):
    @staticmethod
    def related(user):
        return MessageThread.objects.filter(
            Q(participants=user) | Q(thread_messages__sender=user)
        ).distinct().select_related("created_by", "recipient")

    def get(self, request, pk):
        user = get_object_or_404(User, pk=pk)
        return self.paginate(self.related(user), MessageThreadSerializer, review=True, subject=user)


class UserConversationMessagesView(UserConversationsView):
    def get(self, request, pk, thread_id):
        user = get_object_or_404(User, pk=pk)
        thread = get_object_or_404(self.related(user), pk=thread_id)
        audit(request.user, "conversation_reviewed", subject=user, thread_id=thread.pk)
        return self.paginate(
            ThreadMessage.objects.filter(thread=thread).select_related("sender", "reply_to__sender").order_by("-pk"),
            ThreadMessageSerializer,
        )


class UserCreditHistoryView(UserManagementView):
    def get(self, request, pk):
        user = get_object_or_404(User, pk=pk)
        return self.paginate(CreditTransaction.objects.filter(user=user), CreditTransactionSerializer)

    def post(self, request, pk):
        if not is_admin(request.user):
            raise PermissionDenied()
        user = get_object_or_404(User, pk=pk)
        serializer = AdjustmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            entry = adjust_balance(request.user, user=user, **serializer.validated_data)
        except CreditError as error:
            return credit_error(error)
        return Response(CreditTransactionSerializer(entry).data, status=status.HTTP_201_CREATED)


class UserAuditView(UserManagementView):
    def get(self, request, pk):
        user = get_object_or_404(User, pk=pk)
        return self.paginate(AuditEvent.objects.filter(subject=user).select_related("actor"), AuditSerializer)


class RolePermissionCount(Func):
    function = "JSONB_ARRAY_LENGTH"
    output_field = IntegerField()

    def as_sqlite(self, compiler, connection, **extra_context):
        return self.as_sql(compiler, connection, function="JSON_ARRAY_LENGTH", **extra_context)


class RoleOrderingFilter(OrderingFilter):
    def get_ordering(self, request, queryset, view):
        ordering = super().get_ordering(request, queryset, view)
        return (*ordering, "pk") if ordering else None


class RoleListView(generics.ListCreateAPIView):
    serializer_class = RoleSerializer
    queryset = Role.objects.annotate(permission_count=RolePermissionCount("capabilities"))
    filter_backends = (DjangoFilterBackend, SearchFilter, RoleOrderingFilter)
    filterset_fields = ["scope"]
    search_fields = ["label", "code"]
    ordering_fields = ["label", "code", "scope", "permission_count"]
    ordering = ("scope", "code")

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [(IsPlatformAdmin | CanManageUsers)()]
        return [IsPlatformAdmin()]

    @transaction.atomic
    def perform_create(self, serializer):
        lock_platform_access_changes()
        if not is_admin(User.objects.get(pk=self.request.user.pk)):
            raise PermissionDenied()
        role = serializer.save()
        audit(self.request.user, "role_created", role=role.code, scope=role.scope, capabilities=role.capabilities)


class RoleDetailView(generics.RetrieveUpdateAPIView):
    permission_classes = [IsPlatformAdmin]
    serializer_class = RoleSerializer
    queryset = Role.objects.all()
    http_method_names = ["get", "patch", "head", "options"]

    @transaction.atomic
    def patch(self, request, *args, **kwargs):
        lock_platform_access_changes()
        if not is_admin(User.objects.get(pk=request.user.pk)):
            raise PermissionDenied()
        self.queryset = Role.objects.select_for_update()
        return super().patch(request, *args, **kwargs)

    def perform_update(self, serializer):
        before = {"label": serializer.instance.label, "capabilities": serializer.instance.capabilities}
        role = serializer.save()
        if ADMIN in before["capabilities"] and ADMIN not in role.capabilities and not active_platform_administrators().exists():
            raise LastAdministratorRequired()
        after = {"label": role.label, "capabilities": role.capabilities}
        if before != after:
            audit(self.request.user, "role_updated", role=role.code, scope=role.scope, before=before, after=after)


class PermissionCatalogView(generics.GenericAPIView):
    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        return Response([
            {
                "code": code,
                "label": label,
                "description": description,
                "scope": scope,
            }
            for scope, permissions in PERMISSIONS.items()
            for code, (label, description) in permissions.items()
        ])
