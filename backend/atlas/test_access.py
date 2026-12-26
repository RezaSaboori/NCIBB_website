from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password
from django.core import signing
from django.urls import reverse
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from apps.user_management.access import audit, has_capability
from apps.user_management.permission_catalog import ATLAS

from .upstream import atlas_is_ready


COOKIE_NAME = "ncibb_atlas_link_session"
SESSION_SECONDS = 8 * 60 * 60


class AtlasTestThrottle(AnonRateThrottle):
    scope = "atlas-link"
    rate = "5/min"

    def get_ident(self, request):
        return request.META.get("HTTP_X_REAL_IP") or request.META.get("REMOTE_ADDR")

    def allow_request(self, request, view):
        return request.method != "POST" or super().allow_request(request, view)


def _account():
    if not settings.ATLAS_TEST_USER_ID or not settings.ATLAS_TEST_PASSKEY_HASH:
        return None
    user = get_user_model().objects.filter(pk=settings.ATLAS_TEST_USER_ID, is_active=True).first()
    if user is None or not has_capability(user, ATLAS):
        return None
    return user


def _session_salt():
    return f"{COOKIE_NAME}:{settings.ATLAS_TEST_PASSKEY_HASH}"


def get_atlas_test_user(request):
    cookie = request.COOKIES.get(COOKIE_NAME)
    if not cookie or not settings.ATLAS_TEST_PASSKEY_HASH:
        return None
    try:
        user_id = signing.loads(cookie, salt=_session_salt(), max_age=SESSION_SECONDS)
    except signing.BadSignature:
        return None
    return _account() if user_id == settings.ATLAS_TEST_USER_ID else None


@never_cache
@api_view(["GET", "POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([AtlasTestThrottle])
def session(request):
    url = reverse("atlas:test-ui", kwargs={"path": ""})
    if request.method == "GET":
        return Response({"url": url if get_atlas_test_user(request) else None})
    return _unlock(request, url)


def _unlock(request, url):
    user = _account()
    if user is None:
        return Response({"detail": "ATLAS Test is unavailable."}, status=503)
    passkey = request.data.get("passkey") if isinstance(request.data, dict) else None
    if not isinstance(passkey, str) or not check_password(passkey, settings.ATLAS_TEST_PASSKEY_HASH):
        return Response({"detail": "Incorrect passkey."}, status=403)
    if not atlas_is_ready():
        return Response({"detail": "ATLAS is temporarily unavailable."}, status=503)

    audit(user, "atlas.test_session_opened", subject=user)
    response = Response({"url": url})
    response.set_cookie(
        COOKIE_NAME,
        signing.dumps(user.pk, salt=_session_salt()),
        max_age=SESSION_SECONDS,
        path=reverse("atlas:test-session").removesuffix("session/"),
        secure=settings.SESSION_COOKIE_SECURE or request.is_secure(),
        httponly=True,
        samesite="Strict",
    )
    return response
