import json
from django.contrib.auth import authenticate, login , logout
from django.views.decorators.http import require_POST
from django.views.decorators.http import require_GET
from django.views.decorators.csrf import ensure_csrf_cookie
from django.http import JsonResponse
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from .models import Workout
from .serializers import WorkoutSerializer


class WorkoutViewSet(viewsets.ModelViewSet):
    serializer_class = WorkoutSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Workout.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


@ensure_csrf_cookie
def csrf_token(request):
    return JsonResponse({"message": "CSRF cookie set"})

@require_POST
def login_view(request):
    try:
        data = json.loads(request.body)

        username = data.get("username")
        password = data.get("password")

        user = authenticate(
            request,
            username=username,
            password=password
        )

        if user is None:
            return JsonResponse(
                {"detail": "Invalid username or password."},
                status=400
            )

        login(request, user)

        return JsonResponse({
            "message": "Login successful",
            "username": user.username
        })

    except json.JSONDecodeError:
        return JsonResponse(
            {"detail": "Invalid request data."},
            status=400
        )
@require_GET
def check_session(request):
    if request.user.is_authenticated:
        return JsonResponse({
            "authenticated": True,
            "username": request.user.username
        })

    return JsonResponse({
        "authenticated": False
    }, status=401)
@require_POST
def logout_view(request):
    logout(request)
    return JsonResponse({
        "message":"Loggedout successfully"
    })
@require_POST
def register_view(request):
    try:
        data = json.loads(request.body)

        username = (data.get("username") or "").strip()
        email = (data.get("email") or "").strip().lower()
        password = data.get("password") or ""
        confirm_password = data.get("confirm_password") or ""

        if not username or not email or not password:
            return JsonResponse(
                {"detail": "Please fill in all fields."},
                status=400
            )

        if password != confirm_password:
            return JsonResponse(
                {"detail": "Passwords do not match."},
                status=400
            )

        User = get_user_model()

        if User.objects.filter(username__iexact=username).exists():
            return JsonResponse(
                {"detail": "That username is already taken."},
                status=400
            )

        if User.objects.filter(email__iexact=email).exists():
            return JsonResponse(
                {"detail": "An account with this email already exists."},
                status=400
            )

        try:
            validate_password(password)
        except ValidationError as error:
            return JsonResponse(
                {"detail": " ".join(error.messages)},
                status=400
            )

        User.objects.create_user(
            username=username,
            email=email,
            password=password
        )

        return JsonResponse(
            {"message": "Account created successfully."},
            status=201
        )

    except json.JSONDecodeError:
        return JsonResponse(
            {"detail": "Invalid request data."},
            status=400
        )