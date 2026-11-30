import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.exercise import ExerciseResponse


class RoutineTemplateExerciseCreate(BaseModel):
    exercise_id: uuid.UUID
    order_index: int = Field(..., ge=1, description="1-based display order")
    target_sets: int = Field(..., ge=1)
    target_reps: str = Field(..., min_length=1, max_length=50, examples=["8-12", "AMRAP"])
    target_rest_seconds: int | None = Field(default=None, ge=0)
    notes: str | None = None


class RoutineTemplateExerciseResponse(BaseModel):
    id: uuid.UUID
    exercise_id: uuid.UUID
    order_index: int
    target_sets: int
    target_reps: str
    target_rest_seconds: int | None
    notes: str | None
    exercise: ExerciseResponse

    model_config = ConfigDict(from_attributes=True)


class RoutineTemplateCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    description: str | None = None
    exercises: list[RoutineTemplateExerciseCreate] = Field(default_factory=list)


class RoutineTemplateUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    description: str | None = None
    # If provided, replaces the template's exercise list
    exercises: list[RoutineTemplateExerciseCreate] | None = None


class RoutineTemplateResponse(BaseModel):
    id: uuid.UUID
    gym_id: uuid.UUID
    coach_id: uuid.UUID
    name: str
    description: str | None
    created_at: datetime
    updated_at: datetime
    exercises: list[RoutineTemplateExerciseResponse]

    model_config = ConfigDict(from_attributes=True)