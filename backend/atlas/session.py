from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import signing
from django.urls import reverse


from apps.user_management.access import has_capability
from apps.user_management.permission_catalog import ATLAS


COOKIE_NAME = "ncibb_atlas_session"
SESSION_SECONDS = 300


def _cookie_path():
    return reverse("atlas:session").removesuffix("session/")


def set_atlas_session(request, response):
    response.set_cookie(
        COOKIE_NAME,
        signing.dumps(request.user.pk, salt=COOKIE_NAME),
        max_age=SESSION_SECONDS,
        path=_cookie_path(),
        secure=settings.SESSION_COOKIE_SECURE or request.is_secure(),
        httponly=True,
        samesite="Strict",
    )


def clear_atlas_session(response):
    response.delete_cookie(COOKIE_NAME, path=_cookie_path(), samesite="Strict")


def get_atlas_user(request):
    cookie = request.COOKIES.get(COOKIE_NAME)
    if not cookie:
        return None
    try:
        user_id = signing.loads(cookie, salt=COOKIE_NAME, max_age=SESSION_SECONDS)
    except signing.BadSignature:
        return None
    user = get_user_model().objects.filter(pk=user_id, is_active=True).first()
    return user if user is not None and has_capability(user, ATLAS) else None
