# SlotEase

Online appointment booking for salons, clinics and physiotherapy centres.
Customers book in 30 seconds from a business link. Owners run their day from one dashboard. Double bookings never happen.

> Work in progress.

## Stack

- Frontend: React, TypeScript, Vite, Tailwind CSS, Framer Motion
- Backend: FastAPI, SQLAlchemy, Alembic
- Database: PostgreSQL 16
- Auth: JWT with bcrypt-hashed passwords

## Local setup

Requires Docker Desktop, Python 3.12+ and Node 22+.

```bash
cp .env.example .env        # then edit values
docker compose up -d db     # Postgres on localhost:5433
```

Backend and frontend instructions will be added as they are built.
