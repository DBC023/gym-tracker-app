from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Index, String, func, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import UserRole

if TYPE_CHECKING:
    from app.models.gym import Gym
    from app.models.routine import RoutineTemplate
    from app.models.workout import AthleteWorkout


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        Index("ix_users_gym_id_role", "gym_id", "role"),
        Index("ix_users_coach_id", "coach_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )
    gym_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=True
    )
    coach_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, name="user_role", values_callable=lambda e: [m.value for m in e]),
        nullable=False,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    # Relationships
    gym: Mapped[Gym|None] = relationship(back_populates="users")
    coach: Mapped[User | None] = relationship(
        "User", remote_side=[id], back_populates="athletes"
    )
    athletes: Mapped[list[User]] = relationship("User", back_populates="coach")
    routine_templates: Mapped[list[RoutineTemplate]] = relationship(back_populates="coach")
    assigned_workouts: Mapped[list[AthleteWorkout]] = relationship(
        foreign_keys="AthleteWorkout.athlete_id", back_populates="athlete"
    )