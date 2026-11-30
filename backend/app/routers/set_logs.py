import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.enums import UserRole
from app.models.exercise import Exercise
from app.models.user import User
from app.models.workout import AthleteWorkout, AthleteWorkoutExercise, SetLog
from app.schemas.set_log import (
    ExerciseProgressPoint,
    ExerciseProgressResponse,
    SetLogCreate,
    SetLogResponse,
    SetLogUpdate,
)

router = APIRouter(prefix="/set-logs", tags=["Set Logs & Progress"])


def _estimate_1rm(weight_kg: float, reps: int) -> float:
    """Calculates estimated 1-Rep Max using the Epley formula."""
    if reps == 1:
        return round(weight_kg, 2)
    return round(weight_kg * (1 + reps / 30.0), 2)


@router.post(
    "/",
    response_model=SetLogResponse,
    status_code=status.HTTP_201_CREATED,
)
async def log_set(
    payload: SetLogCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SetLog:
    """
    Logs a completed set for a specific exercise in an athlete's workout.
    Automatically populates gym_id, athlete_id, and exercise_id from the parent workout.
    """
    result = await db.execute(
        select(AthleteWorkoutExercise)
        .options(selectinload(AthleteWorkoutExercise.workout))
        .where(AthleteWorkoutExercise.id == payload.athlete_workout_exercise_id)
    )
    workout_exercise = result.scalar_one_or_none()

    if (
        not workout_exercise
        or workout_exercise.workout.gym_id != current_user.gym_id
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workout exercise not found in this gym",
        )

    workout = workout_exercise.workout
    if (
        current_user.role == UserRole.ATHLETE
        and workout.athlete_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only log sets for your own workouts",
        )

    set_log = SetLog(
        gym_id=current_user.gym_id,
        athlete_workout_exercise_id=workout_exercise.id,
        athlete_id=workout.athlete_id,
        exercise_id=workout_exercise.exercise_id,
        set_number=payload.set_number,
        weight_kg=payload.weight_kg,
        reps_completed=payload.reps_completed,
        rpe=payload.rpe,
    )
    db.add(set_log)
    await db.commit()
    await db.refresh(set_log)
    return set_log


@router.get("/workout/{workout_id}", response_model=list[SetLogResponse])
async def list_workout_set_logs(
    workout_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[SetLog]:
    """Returns all logged sets for a given workout."""
    result = await db.execute(
        select(AthleteWorkout).where(
            AthleteWorkout.id == workout_id,
            AthleteWorkout.gym_id == current_user.gym_id,
        )
    )
    workout = result.scalar_one_or_none()
    if not workout:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workout not found",
        )

    if (
        current_user.role == UserRole.ATHLETE
        and workout.athlete_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to view sets for this workout",
        )

    logs_result = await db.execute(
        select(SetLog)
        .join(
            AthleteWorkoutExercise,
            SetLog.athlete_workout_exercise_id == AthleteWorkoutExercise.id,
        )
        .where(AthleteWorkoutExercise.athlete_workout_id == workout_id)
        .order_by(AthleteWorkoutExercise.order_index.asc(), SetLog.set_number.asc())
    )
    return list(logs_result.scalars().all())


@router.patch("/{set_log_id}", response_model=SetLogResponse)
async def update_set_log(
    set_log_id: uuid.UUID,
    payload: SetLogUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SetLog:
    """Corrects weight, reps, or RPE on an existing set log."""
    result = await db.execute(
        select(SetLog).where(
            SetLog.id == set_log_id,
            SetLog.gym_id == current_user.gym_id,
        )
    )
    set_log = result.scalar_one_or_none()
    if not set_log:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Set log not found",
        )

    if (
        current_user.role == UserRole.ATHLETE
        and set_log.athlete_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only edit your own set logs",
        )

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(set_log, field, value)

    await db.commit()
    await db.refresh(set_log)
    return set_log


@router.delete("/{set_log_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_set_log(
    set_log_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    """Deletes an accidental set log."""
    result = await db.execute(
        select(SetLog).where(
            SetLog.id == set_log_id,
            SetLog.gym_id == current_user.gym_id,
        )
    )
    set_log = result.scalar_one_or_none()
    if not set_log:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Set log not found",
        )

    if (
        current_user.role == UserRole.ATHLETE
        and set_log.athlete_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own set logs",
        )

    await db.delete(set_log)
    await db.commit()


@router.get("/progress/{exercise_id}", response_model=ExerciseProgressResponse)
async def get_exercise_progress(
    exercise_id: uuid.UUID,
    athlete_id: uuid.UUID | None = Query(
        default=None,
        description="Required for Coaches/Admins; ignored for Athletes (uses own ID)",
    ),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ExerciseProgressResponse:
    """
    Returns chronological progression, volume, and estimated 1RM for a specific exercise.
    Uses the composite index (athlete_id, exercise_id, performed_at).
    """
    if current_user.role == UserRole.ATHLETE:
        target_athlete_id = current_user.id
    else:
        if athlete_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Coaches must provide an athlete_id query parameter",
            )
        target_athlete_id = athlete_id

    ex_result = await db.execute(
        select(Exercise).where(
            Exercise.id == exercise_id,
            Exercise.gym_id == current_user.gym_id,
        )
    )
    exercise = ex_result.scalar_one_or_none()
    if not exercise:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Exercise not found in this gym",
        )

    logs_result = await db.execute(
        select(SetLog)
        .where(
            SetLog.gym_id == current_user.gym_id,
            SetLog.athlete_id == target_athlete_id,
            SetLog.exercise_id == exercise_id,
        )
        .order_by(SetLog.performed_at.asc(), SetLog.set_number.asc())
    )
    logs = list(logs_result.scalars().all())

    history: list[ExerciseProgressPoint] = []
    max_weight = None
    best_1rm = None

    for log in logs:
        w = float(log.weight_kg)
        vol = round(w * log.reps_completed, 2)
        est_1rm = _estimate_1rm(w, log.reps_completed)

        if max_weight is None or log.weight_kg > max_weight:
            max_weight = log.weight_kg
        if best_1rm is None or est_1rm > best_1rm:
            best_1rm = est_1rm

        history.append(
            ExerciseProgressPoint(
                set_log_id=log.id,
                performed_at=log.performed_at,
                set_number=log.set_number,
                weight_kg=log.weight_kg,
                reps_completed=log.reps_completed,
                rpe=log.rpe,
                volume_kg=vol,
                estimated_1rm_kg=est_1rm,
            )
        )

    return ExerciseProgressResponse(
        athlete_id=target_athlete_id,
        exercise_id=exercise.id,
        exercise_name=exercise.name,
        total_sets=len(history),
        max_weight_kg=max_weight,
        best_estimated_1rm_kg=best_1rm,
        history=history,
    )