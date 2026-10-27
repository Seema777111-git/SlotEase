from fastapi import APIRouter, Cookie, Depends, Header, Response, status
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user, user_from_payload
from app.auth.security import create_token, decode_token
from app.config import settings
from app.database import get_db
from app.errors import AppError
from app.models import Business, User
from app.rate_limit import LOGIN, REFRESH, REGISTER, limit
from app.schemas.auth import (
    BusinessOut,
    LoginRequest,
    MeResponse,
    RegisterRequest,
    TokenResponse,
    UserOut,
)
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["auth"])

REFRESH_COOKIE = "slotease_refresh"
COOKIE_PATH = "/api/v1/auth"
# Browsers can't send a custom header cross-site without a CORS preflight, which our
# allowlist blocks — so requiring it on cookie-authenticated routes stops CSRF.
CSRF_HEADER_VALUE = "SlotEase"


def _set_refresh_cookie(response: Response, user: User) -> None:
    response.set_cookie(
        REFRESH_COOKIE,
        create_token("refresh", user.id, user.business_id, user.token_version),
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        path=COOKIE_PATH,
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        REFRESH_COOKIE, path=COOKIE_PATH, secure=settings.COOKIE_SECURE, httponly=True
    )


def _require_csrf_header(x_requested_with: str | None) -> None:
    if x_requested_with != CSRF_HEADER_VALUE:
        raise AppError(403, "CSRF_CHECK_FAILED", "Missing request header.")


@router.post(
    "/register", status_code=status.HTTP_201_CREATED, dependencies=[Depends(limit(REGISTER))]
)
def register(
    data: RegisterRequest, response: Response, db: Session = Depends(get_db)
) -> TokenResponse:
    user, business = auth_service.register(db, data)
    _set_refresh_cookie(response, user)
    return auth_service.token_response(user, business)


@router.post("/login", dependencies=[Depends(limit(LOGIN))])
def login(data: LoginRequest, response: Response, db: Session = Depends(get_db)) -> TokenResponse:
    user, business = auth_service.authenticate(db, data)
    _set_refresh_cookie(response, user)
    return auth_service.token_response(user, business)


@router.post("/refresh", dependencies=[Depends(limit(REFRESH))])
def refresh(
    response: Response,
    db: Session = Depends(get_db),
    refresh_token: str | None = Cookie(None, alias=REFRESH_COOKIE),
    x_requested_with: str | None = Header(None),
) -> TokenResponse:
    _require_csrf_header(x_requested_with)
    if not refresh_token:
        raise AppError(401, "NOT_AUTHENTICATED", "Please log in.")
    user = user_from_payload(db, decode_token(refresh_token, "refresh"))
    business = db.get(Business, user.business_id)
    assert business is not None
    _set_refresh_cookie(response, user)  # rotate
    return auth_service.token_response(user, business)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response,
    db: Session = Depends(get_db),
    refresh_token: str | None = Cookie(None, alias=REFRESH_COOKIE),
    x_requested_with: str | None = Header(None),
) -> Response:
    _require_csrf_header(x_requested_with)
    if refresh_token:
        try:
            user = user_from_payload(db, decode_token(refresh_token, "refresh"))
        except AppError:
            pass  # already invalid; just clear the cookie
        else:
            auth_service.revoke_sessions(db, user)  # signs out every device
    response.status_code = status.HTTP_204_NO_CONTENT
    _clear_refresh_cookie(response)
    return response


@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> MeResponse:
    business = db.get(Business, user.business_id)
    assert business is not None
    return MeResponse(
        user=UserOut.model_validate(user), business=BusinessOut.model_validate(business)
    )
