import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import WorkoutStatus
from app.schemas.exercise import ExerciseResponse


class AthleteWorkoutExerciseCreate(BaseModel):
    exercise_id: uuid.UUID
    order_index: int = Field(..., ge=1)
    target_sets: int = Field(..., ge=1)
    target_reps: str = Field(..., min_length=1, max_length=50, examples=["8-12", "AMRAP"])
    target_rest_seconds: int | None = Field(default=None, ge=0)
    coach_notes: str | None = None


class AthleteWorkoutExerciseResponse(BaseModel):
    id: uuid.UUID
    exercise_id: uuid.UUID
    order_index: int
    target_sets: int
    target_reps: str
    target_rest_seconds: int | None
    coach_notes: str | None
    athlete_notes: str | None
    exercise: ExerciseResponse

    model_config = ConfigDict(from_attributes=True)


class AssignTemplateRequest(BaseModel):
    athlete_id: uuid.UUID
    routine_template_id: uuid.UUID
    scheduled_date: date
    # Optional: override the template's default name for this athlete
    name: str | None = Field(default=None, min_length=2, max_length=150)


class AthleteWorkoutCreate(BaseModel):
    athlete_id: uuid.UUID
    name: str = Field(..., min_length=2, max_length=150)
    scheduled_date: date
    exercises: list[AthleteWorkoutExerciseCreate] = Field(default_factory=list)


class AthleteWorkoutUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    scheduled_date: date | None = None
    status: WorkoutStatus | None = None
    # If provided, replaces this athlete's exercises without touching any template
    exercises: list[AthleteWorkoutExerciseCreate] | None = None


class WorkoutStatusUpdate(BaseModel):
    status: WorkoutStatus


class AthleteWorkoutResponse(BaseModel):
    id: uuid.UUID
    gym_id: uuid.UUID
    athlete_id: uuid.UUID
    coach_id: uuid.UUID
    source_template_id: uuid.UUID | None
    name: str
    scheduled_date: date
    status: WorkoutStatus
    created_at: datetime
    completed_at: datetime | None
    exercises: list[AthleteWorkoutExerciseResponse]

    model_config = ConfigDict(from_attributes=True)

class AthleteNotesUpdate(BaseModel):
    athlete_notes: str | None = None