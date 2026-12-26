from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import signing
from django.urls import reverse

from apps.user_management.access import capabilities
from apps.user_management.permission_catalog import DATABASE_REPORTS


COOKIE_NAME = "ncibb_database_reports"
SESSION_SECONDS = 300


def reports_path():
    return reverse("database_reports:session").removesuffix("session/")


def set_report_session(request, response):
    response.set_cookie(
        COOKIE_NAME,
        signing.dumps(request.user.pk, salt=COOKIE_NAME),
        max_age=SESSION_SECONDS,
        path=reports_path(),
        secure=settings.SESSION_COOKIE_SECURE or request.is_secure(),
        httponly=True,
        samesite="Strict",
    )


def clear_report_session(response):
    response.delete_cookie(COOKIE_NAME, path=reports_path(), samesite="Strict")


def has_report_session(request, report=None):
    cookie = request.COOKIES.get(COOKIE_NAME)
    if not cookie or request.headers.get("Sec-Fetch-Site") not in (None, "same-origin", "none"):
        return False
    try:
        user_id = signing.loads(cookie, salt=COOKIE_NAME, max_age=SESSION_SECONDS)
    except signing.BadSignature:
        return False
    user = get_user_model().objects.filter(pk=user_id, is_active=True).first()
    if user is None:
        return False
    permissions = capabilities(user)
    if report is None:
        # The older Nginx configuration shares this check between both dashboards.
        return {DATABASE_REPORTS["dqd"], DATABASE_REPORTS["achilles"]} <= permissions
    return DATABASE_REPORTS.get(report) in permissions
