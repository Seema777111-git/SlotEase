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

### Backend

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate          # Windows (macOS/Linux: source .venv/bin/activate)
pip install -r requirements-dev.txt
alembic upgrade head            # create / update tables
uvicorn app.main:app --reload   # http://localhost:8000/health, docs at /docs
pytest                          # uses TEST_DATABASE_URL
ruff check .
```

### Demo data

```bash
cd backend
python -m app.seed_demo   # resets only the 3 demo businesses; safe to re-run
```

| Business | Booking page | Owner login |
|---|---|---|
| Glow Salon (parlour, lunch break) | `/glow-salon` | `demo@slotease.app` |
| Dr. Mehta Clinic (lunch + evening break) | `/dr-mehta-clinic` | `clinic.demo@slotease.app` |
| FlexPhysio | `/flexphysio` | `physio.demo@slotease.app` |

Demo password: `demo1234`. Each business gets 30 days of history and the next 7 days booked.

### Frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173 (style guide at /design)
npm run build      # type-check + production build
npx vitest run     # unit tests
```

### End-to-end tests

With the backend running as `RATE_LIMIT_ENABLED=false uvicorn app.main:app` and the frontend
served on port 5173 (`npm run build && npx vite preview --port 5173`):

```bash
cd frontend
npx playwright test   # phone + desktop, uses installed Chrome; resets demo data first
```
