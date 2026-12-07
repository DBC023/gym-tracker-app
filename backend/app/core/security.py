from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from jwt.exceptions import InvalidTokenError
from pwdlib import PasswordHash

from app.core.config import settings

# Uses Argon2id under the hood (current OWASP standard for password hashing)
password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    """Converts a plain-text password into an Argon2 hash before saving to PostgreSQL."""
    return password_hash.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Checks a login password against the stored hash using constant-time comparison."""
    return password_hash.verify(plain_password, hashed_password)


def create_access_token(
    subject: str,
    gym_id: str|None,
    role: str,
    expires_delta: timedelta | None = None,
) -> str:
    """Generates a signed JWT containing user identity, tenant (gym_id), and role."""
    now = datetime.now(timezone.utc)
    expire = now + (
        expires_delta
        if expires_delta is not None
        else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )

    payload: dict[str, Any] = {
        "sub": subject,       # Standard JWT claim: Subject (User UUID)
        "gym_id": gym_id,     # Multi-tenancy claim: isolates gym data
        "role": role,         # RBAC claim: 'admin', 'coach', or 'athlete'
        "iat": now,           # Issued At timestamp
        "exp": expire,        # Expiration timestamp (mandatory for security)
    }

    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any] | None:
    """
    Validates the JWT signature and expiration.
    Returns the payload dict if valid, or None if tampered with or expired.
    """
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],
        )
        return payload
    except InvalidTokenError:
        return None