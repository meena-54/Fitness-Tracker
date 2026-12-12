from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    WorkoutViewSet,
    csrf_token,
    login_view,
    check_session,
    logout_view,
    register_view
)

router = DefaultRouter()

router.register(
    'workouts',
    WorkoutViewSet,
    basename='workout'
)

urlpatterns = [
    path('csrf/', csrf_token),
    path('login/', login_view),
    path('session/', check_session),
    path('logout/', logout_view),
    path('register/', register_view),
    path('', include(router.urls)),
]