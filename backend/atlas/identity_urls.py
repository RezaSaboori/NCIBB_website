from django.urls import include, path, re_path
from django.views.decorators.cache import never_cache
from oauth2_provider import views

from .identity import AtlasAuthorizationView


identity_patterns = [
    path("authorize/", never_cache(AtlasAuthorizationView.as_view()), name="authorize"),
    path("token/", views.TokenView.as_view(), name="token"),
    re_path(
        r"^\.well-known/openid-configuration/?$",
        views.ConnectDiscoveryInfoView.as_view(),
        name="oidc-connect-discovery-info",
    ),
    path(".well-known/jwks.json", views.JwksInfoView.as_view(), name="jwks-info"),
    path("userinfo/", never_cache(views.UserInfoView.as_view()), name="user-info"),
]

urlpatterns = [path("", include((identity_patterns, "oauth2_provider")))]
