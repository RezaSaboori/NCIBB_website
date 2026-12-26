from http.client import HTTPConnection, HTTPException
from urllib.parse import quote

from django.http import FileResponse, HttpResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.clickjacking import xframe_options_sameorigin
from django.views.decorators.http import require_safe

from .session import has_report_session


@never_cache
@require_safe
@xframe_options_sameorigin
def ares(request, asset=""):
    if not has_report_session(request, "ares"):
        return HttpResponse(status=403)

    # The upstream only serves the Ares build and its published report files.
    # Keep browser credentials at the website and close each upstream response
    # when Django finishes streaming it.
    upstream = HTTPConnection("127.0.0.1", 8183, timeout=10)
    try:
        upstream.request(request.method, f"/{quote(asset)}", headers={"Connection": "close"})
        report = upstream.getresponse()
    except (OSError, HTTPException):
        return HttpResponse("Ares is temporarily unavailable.", status=503)
    finally:
        upstream.close()

    response = FileResponse(
        report, status=report.status, content_type=report.headers.get("Content-Type"),
    )
    if length := report.headers.get("Content-Length"):
        response["Content-Length"] = length
    response["Content-Security-Policy"] = "frame-ancestors 'self'"
    return response
