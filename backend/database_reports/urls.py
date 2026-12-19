from django.urls import path

from . import views


app_name = "database_reports"

urlpatterns = [
    path("session/", views.session, name="session"),
    path("authorize/", views.authorize, name="authorize"),
]
