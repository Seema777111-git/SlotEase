"""Small in-process rate limiter for abuse-prone public routes.

Sliding window per (rule, client IP). Kept in memory, so each worker process counts on its
own: with N workers the real limit is up to N times higher. Fine for one small server; move
the counters to Redis before running several workers or servers.
"""

import threading
import time
from collections import defaultdict, deque
from dataclasses import dataclass

from fastapi import Request

from app.config import settings
from app.errors import AppError


@dataclass(frozen=True)
class Rule:
    name: str
    limit: int
    window_s: int


LOGIN = Rule("login", limit=10, window_s=60)
REGISTER = Rule("register", limit=5, window_s=3600)
BOOKING = Rule("booking", limit=20, window_s=600)
REFRESH = Rule("refresh", limit=30, window_s=60)

_hits: dict[tuple[str, str], deque[float]] = defaultdict(deque)
_lock = threading.Lock()


def client_ip(request: Request) -> str:
    # Behind a reverse proxy, run uvicorn with --proxy-headers so this is the real client.
    return request.client.host if request.client else "unknown"


def check(rule: Rule, request: Request) -> None:
    if not settings.RATE_LIMIT_ENABLED:
        return
    key = (rule.name, client_ip(request))
    now = time.monotonic()
    with _lock:
        hits = _hits[key]
        while hits and hits[0] <= now - rule.window_s:
            hits.popleft()
        if len(hits) >= rule.limit:
            retry = int(hits[0] + rule.window_s - now) + 1
            raise RateLimited(retry)
        hits.append(now)


def reset() -> None:
    with _lock:
        _hits.clear()


class RateLimited(AppError):
    def __init__(self, retry_after: int) -> None:
        super().__init__(
            429, "RATE_LIMITED", "Too many attempts. Please wait a little and try again."
        )
        self.retry_after = retry_after


def limit(rule: Rule):
    """FastAPI dependency: `Depends(limit(LOGIN))`."""

    def dependency(request: Request) -> None:
        check(rule, request)

    return dependency
