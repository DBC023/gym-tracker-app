from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import AnalysisStatus, WorkoutStatus

if TYPE_CHECKING:
    from app.models.exercise import Exercise
    from app.models.routine import RoutineTemplate
    from app.models.user import User


class AthleteWorkout(Base):
    __tablename__ = "athlete_workouts"
    __table_args__ = (
        Index("ix_athlete_workouts_athlete_date", "athlete_id", "scheduled_date"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )
    gym_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False
    )
    athlete_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    coach_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    source_template_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("routine_templates.id", ondelete="SET NULL"),
        nullable=True,
    )
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    scheduled_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[WorkoutStatus] = mapped_column(
        Enum(
            WorkoutStatus,
            name="workout_status",
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
        default=WorkoutStatus.ASSIGNED,
        server_default=text("'assigned'"),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # Relationships
    athlete: Mapped[User] = relationship(
        foreign_keys=[athlete_id], back_populates="assigned_workouts"
    )
    coach: Mapped[User] = relationship(foreign_keys=[coach_id])
    source_template: Mapped[RoutineTemplate | None] = relationship()
    exercises: Mapped[list[AthleteWorkoutExercise]] = relationship(
        back_populates="workout",
        cascade="all, delete-orphan",
        order_by="AthleteWorkoutExercise.order_index",
    )


class AthleteWorkoutExercise(Base):
    __tablename__ = "athlete_workout_exercises"
    __table_args__ = (
        Index("ix_awe_workout_order", "athlete_workout_id", "order_index"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )
    athlete_workout_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("athlete_workouts.id", ondelete="CASCADE"),
        nullable=False,
    )
    exercise_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exercises.id", ondelete="RESTRICT"), nullable=False
    )
    order_index: Mapped[int] = mapped_column(Integer, nullable=False)
    target_sets: Mapped[int] = mapped_column(Integer, nullable=False)
    target_reps: Mapped[str] = mapped_column(String(50), nullable=False)
    target_rest_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    coach_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    athlete_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relationships
    workout: Mapped[AthleteWorkout] = relationship(back_populates="exercises")
    exercise: Mapped[Exercise] = relationship()
    set_logs: Mapped[list[SetLog]] = relationship(
        back_populates="workout_exercise",
        cascade="all, delete-orphan",
        order_by="SetLog.set_number",
    )


class SetLog(Base):
    __tablename__ = "set_logs"
    __table_args__ = (
        Index(
            "idx_athlete_exercise_progress",
            "athlete_id",
            "exercise_id",
            "performed_at",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )
    gym_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False
    )
    athlete_workout_exercise_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("athlete_workout_exercises.id", ondelete="CASCADE"),
        nullable=False,
    )
    athlete_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    exercise_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exercises.id", ondelete="RESTRICT"), nullable=False
    )
    set_number: Mapped[int] = mapped_column(Integer, nullable=False)
    weight_kg: Mapped[Decimal] = mapped_column(Numeric(6, 2), nullable=False)
    reps_completed: Mapped[int] = mapped_column(Integer, nullable=False)
    rpe: Mapped[Decimal | None] = mapped_column(Numeric(3, 1), nullable=True)
    performed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    # Relationships
    workout_exercise: Mapped[AthleteWorkoutExercise] = relationship(
        back_populates="set_logs"
    )
    exercise: Mapped[Exercise] = relationship()
    media: Mapped[list[SetMedia]] = relationship(
        back_populates="set_log", cascade="all, delete-orphan"
    )


class SetMedia(Base):
    __tablename__ = "set_media"
    __table_args__ = (
        Index("ix_set_media_set_log_id", "set_log_id"),
        Index("ix_set_media_analysis_status", "analysis_status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )
    set_log_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("set_logs.id", ondelete="CASCADE"), nullable=False
    )
    storage_url: Mapped[str] = mapped_column(String(500), nullable=False)
    media_type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="video/mp4",
        server_default=text("'video/mp4'"),
    )
    analysis_status: Mapped[AnalysisStatus] = mapped_column(
        Enum(
            AnalysisStatus,
            name="analysis_status",
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
        default=AnalysisStatus.PENDING,
        server_default=text("'pending'"),
    )
    ai_metrics: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    coach_feedback: Mapped[str | None] = mapped_column(Text, nullable=True)
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    # Relationships
    set_log: Mapped[SetLog] = relationship(back_populates="media")