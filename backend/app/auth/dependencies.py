"""Who is calling? Every protected route depends on these.

The tenant (business_id) always comes from the user row in the database,
never from the request body or query string.
"""

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.auth.security import decode_token
from app.database import get_db
from app.errors import AppError
from app.models import User, UserRole

bearer = HTTPBearer(auto_error=False)


def user_from_payload(db: Session, payload: dict[str, object]) -> User:
    invalid = AppError(401, "INVALID_TOKEN", "Invalid authentication token.")
    try:
        user_id = int(str(payload["sub"]))
    except ValueError as exc:
        raise invalid from exc
    user = db.get(User, user_id)
    if user is None or user.business_id != payload["bid"] or user.token_version != payload["ver"]:
        raise invalid
    return user


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    if creds is None or creds.scheme.lower() != "bearer":
        raise AppError(401, "NOT_AUTHENTICATED", "Please log in.")
    return user_from_payload(db, decode_token(creds.credentials, "access"))


def require_owner(user: User = Depends(get_current_user)) -> User:
    if user.role != UserRole.OWNER:
        raise AppError(403, "FORBIDDEN", "Only the business owner can do this.")
    return user
