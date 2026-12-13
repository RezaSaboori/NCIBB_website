from django.urls import path, re_path

from . import views


app_name = "atlas"

urlpatterns = [
    path("session/", views.session, name="session"),
    re_path(r"^ui/(?P<path>.*)$", views.proxy, {"service": "ui"}, name="ui"),
    re_path(r"^WebAPI/(?P<path>.*)$", views.proxy, {"service": "webapi"}, name="webapi"),
]
