import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ExerciseBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    muscle_group: str = Field(..., min_length=2, max_length=100)
    equipment: str | None = Field(default=None, max_length=100)
    instructions: str | None = None
    reference_media_url: str | None = Field(default=None, max_length=500)


class ExerciseCreate(ExerciseBase):
    pass


class ExerciseUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    muscle_group: str | None = Field(default=None, min_length=2, max_length=100)
    equipment: str | None = Field(default=None, max_length=100)
    instructions: str | None = None
    reference_media_url: str | None = Field(default=None, max_length=500)


class ExerciseResponse(ExerciseBase):
    id: uuid.UUID
    gym_id: uuid.UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)