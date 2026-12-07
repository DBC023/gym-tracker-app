from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import require_admin
from app.core.security import hash_password
from app.db.session import get_db
from app.models.enums import UserRole
from app.models.gym import Gym
from app.models.user import User
from app.schemas.admin import CoachCreate, GymCreate, GymResponse
from app.schemas.auth import UserResponse

router = APIRouter(
    prefix="/admin",
    tags=["Admin"],
    dependencies=[Depends(require_admin)],
)


@router.post("/gyms", response_model=GymResponse, status_code=status.HTTP_201_CREATED)
async def create_gym(
    payload: GymCreate,
    db: AsyncSession = Depends(get_db),
) -> Gym:
    """Creates a new gym tenant."""
    gym = Gym(name=payload.name.strip())
    db.add(gym)
    await db.commit()
    await db.refresh(gym)
    return gym


@router.get("/gyms", response_model=list[GymResponse])
async def list_gyms(
    db: AsyncSession = Depends(get_db),
) -> list[Gym]:
    """Lists all gyms in the platform."""
    result = await db.execute(select(Gym).order_by(Gym.name.asc()))
    return list(result.scalars().all())


@router.post("/coaches", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_coach(
    payload: CoachCreate,
    db: AsyncSession = Depends(get_db),
) -> User:
    """Creates a new coach assigned to an existing gym."""
    gym_result = await db.execute(select(Gym).where(Gym.id == payload.gym_id))
    if gym_result.scalar_one_or_none() is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Gym not found",
        )

    existing = await db.execute(select(User).where(User.email == payload.email))
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists",
        )

    coach = User(
        gym_id=payload.gym_id,
        email=payload.email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        role=UserRole.COACH,
    )
    db.add(coach)
    await db.commit()
    await db.refresh(coach)
    return coach


@router.get("/coaches", response_model=list[UserResponse])
async def list_coaches(
    db: AsyncSession = Depends(get_db),
) -> list[User]:
    """Lists all coaches across all gyms."""
    result = await db.execute(
        select(User)
        .where(User.role == UserRole.COACH)
        .order_by(User.full_name.asc())
    )
    return list(result.scalars().all())