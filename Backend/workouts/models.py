from django.db import models
from django.conf import settings


class Workout(models.Model):
    user = models.ForeignKey(
    settings.AUTH_USER_MODEL,
    on_delete=models.CASCADE,
    related_name="workouts"
)
    activity_type = models.CharField(max_length=20)
    workout_date = models.DateField()
    duration = models.PositiveIntegerField()
    steps = models.PositiveIntegerField(default=0)
    calories = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.activity_type} - {self.workout_date}"