import uuid
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class GymCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)


class GymResponse(BaseModel):
    id: uuid.UUID
    name: str

    model_config = ConfigDict(from_attributes=True)


class CoachCreate(BaseModel):
    gym_id: uuid.UUID
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=150)