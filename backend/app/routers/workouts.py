import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.deps import get_current_user, require_coach
from app.db.session import get_db
from app.models.enums import UserRole, WorkoutStatus
from app.models.exercise import Exercise
from app.models.routine import RoutineTemplate
from app.models.user import User
from app.models.workout import AthleteWorkout, AthleteWorkoutExercise
from app.schemas.workout import (
    AssignTemplateRequest,
    AthleteNotesUpdate,
    AthleteWorkoutCreate,
    AthleteWorkoutExerciseResponse,
    AthleteWorkoutResponse,
    AthleteWorkoutUpdate,
    WorkoutStatusUpdate,
)

router = APIRouter(prefix="/workouts", tags=["Athlete Workouts"])


def _workout_query():
    """Base query that eagerly loads workout exercises and their master exercise info."""
    return select(AthleteWorkout).options(
        selectinload(AthleteWorkout.exercises).selectinload(
            AthleteWorkoutExercise.exercise
        )
    )


async def _validate_athlete(
    db: AsyncSession, gym_id: uuid.UUID, athlete_id: uuid.UUID
) -> User:
    """Ensures the target user exists, belongs to the same gym, and is an athlete."""
    result = await db.execute(
        select(User).where(
            User.id == athlete_id,
            User.gym_id == gym_id,
            User.role == UserRole.ATHLETE,
        )
    )
    athlete = result.scalar_one_or_none()
    if not athlete:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Athlete not found in this gym",
        )
    return athlete


async def _validate_gym_exercises(
    db: AsyncSession, gym_id: uuid.UUID, exercise_ids: list[uuid.UUID]
) -> None:
    if not exercise_ids:
        return
    unique_ids = set(exercise_ids)
    result = await db.execute(
        select(Exercise.id).where(
            Exercise.gym_id == gym_id,
            Exercise.id.in_(unique_ids),
        )
    )
    missing = unique_ids - set(result.scalars().all())
    if missing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Exercises not found in this gym: {[str(m) for m in missing]}",
        )


@router.post(
    "/assign-template",
    response_model=AthleteWorkoutResponse,
    status_code=status.HTTP_201_CREATED,
)
async def assign_routine_template(
    payload: AssignTemplateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_coach),
) -> AthleteWorkout:
    """
    Clones a RoutineTemplate into an independent AthleteWorkout copy.
    Future edits to the template or this workout will NOT affect each other.
    """
    await _validate_athlete(db, current_user.gym_id, payload.athlete_id)

    result = await db.execute(
        select(RoutineTemplate)
        .options(selectinload(RoutineTemplate.exercises))
        .where(
            RoutineTemplate.id == payload.routine_template_id,
            RoutineTemplate.gym_id == current_user.gym_id,
        )
    )
    template = result.scalar_one_or_none()
    if not template:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Routine template not found",
        )

    workout = AthleteWorkout(
        gym_id=current_user.gym_id,
        athlete_id=payload.athlete_id,
        coach_id=current_user.id,
        source_template_id=template.id,
        name=payload.name or template.name,
        scheduled_date=payload.scheduled_date,
        exercises=[
            AthleteWorkoutExercise(
                exercise_id=ex.exercise_id,
                order_index=ex.order_index,
                target_sets=ex.target_sets,
                target_reps=ex.target_reps,
                target_rest_seconds=ex.target_rest_seconds,
                coach_notes=ex.notes,
            )
            for ex in template.exercises
        ],
    )
    db.add(workout)
    await db.commit()

    refreshed = await db.execute(
        _workout_query().where(AthleteWorkout.id == workout.id)
    )
    return refreshed.scalar_one()


@router.post(
    "/",
    response_model=AthleteWorkoutResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_custom_workout(
    payload: AthleteWorkoutCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_coach),
) -> AthleteWorkout:
    """Create an athlete workout exercise-by-exercise without a template."""
    await _validate_athlete(db, current_user.gym_id, payload.athlete_id)
    await _validate_gym_exercises(
        db, current_user.gym_id, [ex.exercise_id for ex in payload.exercises]
    )

    workout = AthleteWorkout(
        gym_id=current_user.gym_id,
        athlete_id=payload.athlete_id,
        coach_id=current_user.id,
        source_template_id=None,
        name=payload.name,
        scheduled_date=payload.scheduled_date,
        exercises=[
            AthleteWorkoutExercise(**ex.model_dump()) for ex in payload.exercises
        ],
    )
    db.add(workout)
    await db.commit()

    refreshed = await db.execute(
        _workout_query().where(AthleteWorkout.id == workout.id)
    )
    return refreshed.scalar_one()


@router.get("/", response_model=list[AthleteWorkoutResponse])
async def list_workouts(
    athlete_id: uuid.UUID | None = Query(
        default=None, description="Coach filter: view workouts for a specific athlete"
    ),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[AthleteWorkout]:
    """Athletes see only their own workouts; Coaches can see all or filter by athlete."""
    query = _workout_query().where(AthleteWorkout.gym_id == current_user.gym_id)

    if current_user.role == UserRole.ATHLETE:
        query = query.where(AthleteWorkout.athlete_id == current_user.id)
    elif athlete_id is not None:
        query = query.where(AthleteWorkout.athlete_id == athlete_id)

    query = query.order_by(AthleteWorkout.scheduled_date.desc())
    result = await db.execute(query)
    return list(result.scalars().all())


@router.get("/{workout_id}", response_model=AthleteWorkoutResponse)
async def get_workout(
    workout_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AthleteWorkout:
    """Get a single workout by ID."""
    result = await db.execute(
        _workout_query().where(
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
            detail="Not authorized to view this workout",
        )
    return workout


@router.patch("/{workout_id}", response_model=AthleteWorkoutResponse)
async def update_workout(
    workout_id: uuid.UUID,
    payload: AthleteWorkoutUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_coach),
) -> AthleteWorkout:
    """Coach modifies an athlete's independent workout copy."""
    result = await db.execute(
        _workout_query().where(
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

    if payload.name is not None:
        workout.name = payload.name
    if payload.scheduled_date is not None:
        workout.scheduled_date = payload.scheduled_date
    if payload.status is not None:
        workout.status = payload.status
        workout.completed_at = (
            datetime.now(timezone.utc)
            if payload.status == WorkoutStatus.COMPLETED
            else None
        )
    if payload.exercises is not None:
        await _validate_gym_exercises(
            db, current_user.gym_id, [ex.exercise_id for ex in payload.exercises]
        )
        workout.exercises = [
            AthleteWorkoutExercise(**ex.model_dump()) for ex in payload.exercises
        ]

    await db.commit()

    refreshed = await db.execute(
        _workout_query().where(AthleteWorkout.id == workout.id)
    )
    return refreshed.scalar_one()


@router.patch("/{workout_id}/status", response_model=AthleteWorkoutResponse)
async def update_workout_status(
    workout_id: uuid.UUID,
    payload: WorkoutStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AthleteWorkout:
    """Allows an athlete (or coach) to mark a workout as in_progress, completed, or skipped."""
    result = await db.execute(
        _workout_query().where(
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
            detail="Not authorized to update this workout",
        )

    workout.status = payload.status
    workout.completed_at = (
        datetime.now(timezone.utc)
        if payload.status == WorkoutStatus.COMPLETED
        else None
    )
    await db.commit()

    refreshed = await db.execute(
        _workout_query().where(AthleteWorkout.id == workout.id)
    )
    return refreshed.scalar_one()

@router.patch(
    "/exercises/{workout_exercise_id}/notes",
    response_model=AthleteWorkoutExerciseResponse,
)
async def update_athlete_notes(
    workout_exercise_id: uuid.UUID,
    payload: AthleteNotesUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AthleteWorkoutExercise:
    """Allows an athlete (or coach) to save optional observations for an exercise."""
    result = await db.execute(
        select(AthleteWorkoutExercise)
        .options(
            selectinload(AthleteWorkoutExercise.workout),
            selectinload(AthleteWorkoutExercise.exercise),
        )
        .where(AthleteWorkoutExercise.id == workout_exercise_id)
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

    if (
        current_user.role == UserRole.ATHLETE
        and workout_exercise.workout.athlete_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only add notes to your own workouts",
        )

    workout_exercise.athlete_notes = payload.athlete_notes
    await db.commit()
    await db.refresh(workout_exercise)
    return workout_exercise

@router.delete("/{workout_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_workout(
    workout_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_coach),
) -> None:
    """Delete an assigned workout (Coach/Admin only)."""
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

    await db.delete(workout)
    await db.commit()