from django.conf import settings
from django.http import HttpResponseForbidden
from oauth2_provider.oauth2_validators import OAuth2Validator
from oauth2_provider.views import AuthorizationView

from apps.user_management.access import has_capability
from apps.user_management.permission_catalog import ATLAS

from .session import get_atlas_user


def can_use_atlas_identity(user):
    return user is not None and user.is_active and has_capability(user, ATLAS)


class AtlasAuthorizationView(AuthorizationView):
    def dispatch(self, request, *args, **kwargs):
        user = get_atlas_user(request)
        if (
            request.method != "GET"
            or user is None
            or user.last_login is None
            or request.GET.get("client_id") != settings.ATLAS_OIDC_CLIENT_ID
            or request.GET.get("code_challenge_method") != "S256"
        ):
            return HttpResponseForbidden("An active NCIBB Atlas session is required.")
        request.user = user
        return super().dispatch(request, *args, **kwargs)


class AtlasIdentityValidator(OAuth2Validator):
    def validate_response_type(self, client_id, response_type, client, request, *args, **kwargs):
        return (
            client_id == settings.ATLAS_OIDC_CLIENT_ID
            and client.client_type == client.CLIENT_CONFIDENTIAL
            and response_type == "code"
            and super().validate_response_type(client_id, response_type, client, request, *args, **kwargs)
        )

    def validate_grant_type(self, client_id, grant_type, client, request, *args, **kwargs):
        return (
            client_id == settings.ATLAS_OIDC_CLIENT_ID
            and grant_type == "authorization_code"
            and super().validate_grant_type(client_id, grant_type, client, request, *args, **kwargs)
        )

    def validate_code(self, client_id, code, client, request, *args, **kwargs):
        return super().validate_code(client_id, code, client, request, *args, **kwargs) and can_use_atlas_identity(
            request.user
        )

    def validate_bearer_token(self, token, scopes, request):
        return super().validate_bearer_token(token, scopes, request) and can_use_atlas_identity(request.user)

    def get_additional_claims(self, request):
        user = request.user
        return {"name": user.get_full_name() or user.username}
