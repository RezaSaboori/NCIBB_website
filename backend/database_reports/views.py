from django.http import HttpResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.authentication import JWTAuthentication

from apps.user_management.access import capabilities
from apps.user_management.permission_catalog import DATABASE_REPORTS

from .session import has_report_session, reports_path, set_report_session


@never_cache
@api_view(["POST"])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def session(request):
    permissions = capabilities(request.user)
    root = reports_path()
    reports = {
        name: f"{root}{name}/"
        for name, permission in DATABASE_REPORTS.items()
        if permission in permissions
    }
    if not reports:
        return Response({"detail": "دسترسی به گزارش دیتابیس مجاز نیست."}, status=403)
    response = Response(reports)
    set_report_session(request, response)
    return response


@never_cache
@require_GET
def authorize(request, report=None):
    return HttpResponse(status=204 if has_report_session(request, report) else 403)
