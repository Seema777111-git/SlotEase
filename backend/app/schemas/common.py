"""Shared field validators."""

import re
from zoneinfo import available_timezones

PHONE_RE = re.compile(r"^\+[1-9]\d{7,14}$")
SLUG_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")

# Paths the frontend/API use; a business can't take them as its booking URL.
RESERVED_SLUGS = frozenset(
    {
        "admin", "api", "app", "assets", "auth", "book", "dashboard", "demo", "docs",
        "health", "help", "login", "logout", "pricing", "public", "register", "settings",
        "signup", "slotease", "static", "support", "www",
    }
)  # fmt: skip

_TIMEZONES = available_timezones()


def normalize_phone(value: str) -> str:
    """Accepts '98765 43210', '098765-43210', '+91 98765 43210' → '+919876543210'.
    A bare 10-digit number is treated as Indian (+91)."""
    raw = value.strip()
    digits = re.sub(r"\D", "", raw)
    if raw.startswith("+"):
        phone = "+" + digits
    elif len(digits) == 11 and digits.startswith("0"):
        phone = "+91" + digits[1:]
    elif len(digits) == 10:
        phone = "+91" + digits
    else:
        phone = "+" + digits
    if not PHONE_RE.match(phone):
        raise ValueError("Enter a valid phone number")
    return phone


def validate_slug(value: str) -> str:
    slug = value.strip().lower()
    if not (3 <= len(slug) <= 50) or not SLUG_RE.match(slug):
        raise ValueError("Use 3-50 lowercase letters, numbers and single hyphens")
    if slug in RESERVED_SLUGS:
        raise ValueError("This link name is reserved")
    return slug


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:50].strip("-")
    return slug if len(slug) >= 3 else f"{slug}-biz".strip("-")


def validate_timezone(value: str) -> str:
    if value not in _TIMEZONES:
        raise ValueError("Unknown timezone")
    return value
