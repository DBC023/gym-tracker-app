import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class SetLogCreate(BaseModel):
    athlete_workout_exercise_id: uuid.UUID
    set_number: int = Field(..., ge=1)
    weight_kg: Decimal = Field(..., ge=0, max_digits=6, decimal_places=2)
    reps_completed: int = Field(..., ge=1)
    rpe: Decimal | None = Field(
        default=None, ge=1, le=10, max_digits=3, decimal_places=1
    )


class SetLogUpdate(BaseModel):
    weight_kg: Decimal | None = Field(
        default=None, ge=0, max_digits=6, decimal_places=2
    )
    reps_completed: int | None = Field(default=None, ge=1)
    rpe: Decimal | None = Field(
        default=None, ge=1, le=10, max_digits=3, decimal_places=1
    )


class SetLogResponse(BaseModel):
    id: uuid.UUID
    gym_id: uuid.UUID
    athlete_workout_exercise_id: uuid.UUID
    athlete_id: uuid.UUID
    exercise_id: uuid.UUID
    set_number: int
    weight_kg: Decimal
    reps_completed: int
    rpe: Decimal | None
    performed_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ExerciseProgressPoint(BaseModel):
    set_log_id: uuid.UUID
    performed_at: datetime
    set_number: int
    weight_kg: Decimal
    reps_completed: int
    rpe: Decimal | None
    volume_kg: float
    estimated_1rm_kg: float


class ExerciseProgressResponse(BaseModel):
    athlete_id: uuid.UUID
    exercise_id: uuid.UUID
    exercise_name: str
    total_sets: int
    max_weight_kg: Decimal | None
    best_estimated_1rm_kg: float | None
    history: list[ExerciseProgressPoint]