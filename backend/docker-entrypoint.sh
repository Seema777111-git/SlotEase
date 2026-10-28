#!/bin/sh
# Apply migrations, then serve. --proxy-headers: Caddy sits in front, so client IPs are real.
set -e
alembic upgrade head
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips='*' --workers "${WEB_WORKERS:-2}"
