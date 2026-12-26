from django.urls import path, re_path

from . import test_access, views


app_name = "atlas"

urlpatterns = [
    path("session/", views.session, name="session"),
    path("test/session/", test_access.session, name="test-session"),
    re_path(r"^test/ui/(?P<path>.*)$", views.proxy, {"service": "ui", "test": True}, name="test-ui"),
    re_path(r"^test/WebAPI/(?P<path>.*)$", views.proxy, {"service": "webapi", "test": True}, name="test-webapi"),
    re_path(r"^ui/(?P<path>.*)$", views.proxy, {"service": "ui"}, name="ui"),
    re_path(r"^WebAPI/(?P<path>.*)$", views.proxy, {"service": "webapi"}, name="webapi"),
]
