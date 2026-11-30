import uuid
from pydantic import BaseModel, ConfigDict, EmailStr

from app.models.enums import UserRole


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: uuid.UUID
    gym_id: uuid.UUID
    coach_id: uuid.UUID | None
    email: EmailStr
    full_name: str
    role: UserRole
    is_active: bool

    # Allows Pydantic to read data directly from SQLAlchemy model objects
    model_config = ConfigDict(from_attributes=True)