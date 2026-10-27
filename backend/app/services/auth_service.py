import logging

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.security import create_token, hash_password, verify_password
from app.config import settings
from app.errors import AppError
from app.models import Business, User, UserRole
from app.schemas.auth import BusinessOut, LoginRequest, RegisterRequest, TokenResponse, UserOut
from app.schemas.common import RESERVED_SLUGS, slugify

logger = logging.getLogger(__name__)


def _slug_taken(db: Session, slug: str) -> bool:
    return db.scalar(select(Business.id).where(Business.slug == slug)) is not None


def _free_slug(db: Session, name: str) -> str:
    base = slugify(name)[:45].strip("-")
    if base in RESERVED_SLUGS:
        base = f"{base}-biz"
    slug, n = base, 2
    while _slug_taken(db, slug):
        slug, n = f"{base}-{n}", n + 1
    return slug


def token_response(user: User, business: Business) -> TokenResponse:
    return TokenResponse(
        access_token=create_token("access", user.id, business.id, user.token_version),
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserOut.model_validate(user),
        business=BusinessOut.model_validate(business),
    )


def register(db: Session, data: RegisterRequest) -> tuple[User, Business]:
    if db.scalar(select(User.id).where(User.email == data.email)) is not None:
        raise AppError(409, "EMAIL_TAKEN", "An account with this email already exists.")
    if data.slug and _slug_taken(db, data.slug):
        raise AppError(409, "SLUG_TAKEN", "This booking link is already taken.")

    business = Business(
        name=data.business_name,
        slug=data.slug or _free_slug(db, data.business_name),
        phone=data.phone,
        timezone=data.timezone,
    )
    db.add(business)
    db.flush()
    # Role and tenant are decided here on the server, never by the client.
    user = User(
        business_id=business.id,
        email=data.email,
        password_hash=hash_password(data.password),
        role=UserRole.OWNER.value,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:  # lost a race with a simultaneous sign-up
        db.rollback()
        raise AppError(409, "ACCOUNT_CONFLICT", "Email or booking link already taken.") from exc
    logger.info("Registered business %s (id=%s)", business.slug, business.id)
    return user, business


def authenticate(db: Session, data: LoginRequest) -> tuple[User, Business]:
    user = db.scalar(select(User).where(User.email == data.email))
    password_ok = verify_password(data.password, user.password_hash if user else None)
    if user is None or not password_ok:
        raise AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.")
    business = db.get(Business, user.business_id)
    assert business is not None  # FK guarantees it
    return user, business


def revoke_sessions(db: Session, user: User) -> None:
    user.token_version += 1
    db.commit()
