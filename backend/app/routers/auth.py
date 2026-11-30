from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user
from app.core.deps import require_coach
from app.core.security import create_access_token, verify_password
from app.models.enums import UserRole
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import Token, UserResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/login", response_model=Token)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
) -> Token:
    """Authenticates a user by email & password and returns a signed JWT."""
    result = await db.execute(
        select(User).where(User.email == form_data.username)
    )
    user = result.scalar_one_or_none()

    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive",
        )

    access_token = create_access_token(
        subject=str(user.id),
        gym_id=str(user.gym_id),
        role=user.role.value,
    )
    return Token(access_token=access_token)


@router.get("/me", response_model=UserResponse)
async def read_current_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """Returns the profile of the currently authenticated user."""
    return current_user

@router.get("/athletes", response_model=list[UserResponse])
async def list_gym_athletes(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_coach),
) -> list[User]:
    """Lists all active athletes in the coach's gym for assignment dropdowns."""
    result = await db.execute(
        select(User)
        .where(
            User.gym_id == current_user.gym_id,
            User.role == UserRole.ATHLETE,
            User.is_active.is_(True),
        )
        .order_by(User.full_name.asc())
    )
    return list(result.scalars().all())

