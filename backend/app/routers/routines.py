import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.deps import require_coach
from app.db.session import get_db
from app.models.exercise import Exercise
from app.models.routine import RoutineTemplate, RoutineTemplateExercise
from app.models.user import User
from app.schemas.routine import (
    RoutineTemplateCreate,
    RoutineTemplateResponse,
    RoutineTemplateUpdate,
)

router = APIRouter(prefix="/routines", tags=["Routine Templates"])


def _routine_query():
    """Base query that eagerly loads routine exercises and their master exercise info."""
    return select(RoutineTemplate).options(
        selectinload(RoutineTemplate.exercises).selectinload(
            RoutineTemplateExercise.exercise
        )
    )


async def _validate_gym_exercises(
    db: AsyncSession, gym_id: uuid.UUID, exercise_ids: list[uuid.UUID]
) -> None:
    """Ensures all referenced exercises exist and belong to the coach's gym."""
    if not exercise_ids:
        return
    unique_ids = set(exercise_ids)
    result = await db.execute(
        select(Exercise.id).where(
            Exercise.gym_id == gym_id,
            Exercise.id.in_(unique_ids),
        )
    )
    found_ids = set(result.scalars().all())
    missing = unique_ids - found_ids
    if missing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Exercises not found in this gym: {[str(m) for m in missing]}",
        )


@router.post(
    "/",
    response_model=RoutineTemplateResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_routine_template(
    payload: RoutineTemplateCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_coach),
) -> RoutineTemplate:
    """Create a reusable routine template with its ordered exercises (Coach/Admin only)."""
    await _validate_gym_exercises(
        db, current_user.gym_id, [ex.exercise_id for ex in payload.exercises]
    )

    routine = RoutineTemplate(
        gym_id=current_user.gym_id,
        coach_id=current_user.id,
        name=payload.name,
        description=payload.description,
        exercises=[
            RoutineTemplateExercise(**ex.model_dump()) for ex in payload.exercises
        ],
    )
    db.add(routine)
    await db.commit()

    # Re-fetch with eager-loaded relationships for the response
    result = await db.execute(
        _routine_query().where(RoutineTemplate.id == routine.id)
    )
    return result.scalar_one()


@router.get("/", response_model=list[RoutineTemplateResponse])
async def list_routine_templates(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_coach),
) -> list[RoutineTemplate]:
    """List all routine templates in the coach's gym."""
    result = await db.execute(
        _routine_query()
        .where(RoutineTemplate.gym_id == current_user.gym_id)
        .order_by(RoutineTemplate.created_at.desc())
    )
    return list(result.scalars().all())


@router.get("/{routine_id}", response_model=RoutineTemplateResponse)
async def get_routine_template(
    routine_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_coach),
) -> RoutineTemplate:
    """Get a single routine template by ID."""
    result = await db.execute(
        _routine_query().where(
            RoutineTemplate.id == routine_id,
            RoutineTemplate.gym_id == current_user.gym_id,
        )
    )
    routine = result.scalar_one_or_none()
    if not routine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Routine template not found",
        )
    return routine


@router.patch("/{routine_id}", response_model=RoutineTemplateResponse)
async def update_routine_template(
    routine_id: uuid.UUID,
    payload: RoutineTemplateUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_coach),
) -> RoutineTemplate:
    """Update a routine template's metadata and/or replace its exercise list."""
    result = await db.execute(
        _routine_query().where(
            RoutineTemplate.id == routine_id,
            RoutineTemplate.gym_id == current_user.gym_id,
        )
    )
    routine = result.scalar_one_or_none()
    if not routine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Routine template not found",
        )

    if payload.name is not None:
        routine.name = payload.name
    if payload.description is not None:
        routine.description = payload.description

    if payload.exercises is not None:
        await _validate_gym_exercises(
            db, current_user.gym_id, [ex.exercise_id for ex in payload.exercises]
        )
        # cascade="all, delete-orphan" cleanly removes old rows and inserts the new list
        routine.exercises = [
            RoutineTemplateExercise(**ex.model_dump()) for ex in payload.exercises
        ]

    await db.commit()

    refreshed = await db.execute(
        _routine_query().where(RoutineTemplate.id == routine.id)
    )
    return refreshed.scalar_one()


@router.delete("/{routine_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_routine_template(
    routine_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_coach),
) -> None:
    """Delete a routine template. Existing athlete workouts remain intact."""
    result = await db.execute(
        select(RoutineTemplate).where(
            RoutineTemplate.id == routine_id,
            RoutineTemplate.gym_id == current_user.gym_id,
        )
    )
    routine = result.scalar_one_or_none()
    if not routine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Routine template not found",
        )

    await db.delete(routine)
    await db.commit()