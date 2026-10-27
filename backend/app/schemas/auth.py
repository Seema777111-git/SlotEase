from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field

from app.schemas.common import normalize_phone, validate_slug, validate_timezone

Password = Annotated[str, Field(min_length=8, max_length=72)]  # bcrypt uses max 72 bytes
Email = Annotated[EmailStr, AfterValidator(lambda v: v.lower())]


class RegisterRequest(BaseModel):
    # forbid: a client can't sneak in role, business_id, plan, etc.
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    business_name: str = Field(min_length=2, max_length=120)
    slug: Annotated[str, AfterValidator(validate_slug)] | None = None
    phone: Annotated[str, AfterValidator(normalize_phone)]
    timezone: Annotated[str, AfterValidator(validate_timezone)] = "Asia/Kolkata"
    email: Email
    password: Password


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: Email
    password: str = Field(min_length=1, max_length=72)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    role: str


class BusinessOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    phone: str
    plan: str
    timezone: str


class MeResponse(BaseModel):
    user: UserOut
    business: BusinessOut


class TokenResponse(MeResponse):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
