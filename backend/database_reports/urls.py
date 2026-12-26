from django.urls import path

from . import ares, views


app_name = "database_reports"

urlpatterns = [
    path("session/", views.session, name="session"),
    path("authorize/", views.authorize, name="authorize"),
    path("authorize/<slug:report>/", views.authorize, name="authorize_report"),
    path("ares/", ares.ares, name="ares"),
    path("ares/<path:asset>", ares.ares),
]
