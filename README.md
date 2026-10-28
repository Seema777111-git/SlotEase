# SlotEase

Online appointment booking for salons, beauty parlours, clinics and physiotherapy centres.
Customers book in under a minute from a business's own link, with no app and no login. Owners run their day
from one dashboard. Double bookings never happen: the database itself refuses them.

![Landing page](screenshots/landing.jpg)

| Customer booking page | On a phone | Owner dashboard |
|---|---|---|
| ![Booking page](screenshots/booking.jpg) | ![Booking on a phone](screenshots/booking-phone.jpg) | ![Today dashboard](screenshots/dashboard.jpg) |

## Features

- **Booking page per business** (`/glow-salon`): services with ₹ prices, a month calendar, free times only,
  name + phone, booking ID on confirmation. Each business has its own colour, font, logo and cover photos.
- **No double booking**: one booking per start time and no overlapping bookings, enforced by PostgreSQL
  constraints inside a transaction. The second customer gets `409 SLOT_TAKEN` and fresh times.
- **Slots** respect working hours (up to 3 sessions a day, the gaps are breaks), service length, existing
  bookings, the business's timezone and a 60-day booking window.
- **Owner dashboard**: Today (next up, numbers, day timeline, mark Done / No-show / Cancel with same-day undo),
  Week, Stats (bookings, no-show rate, revenue, busiest day), Services, Working hours, Settings.
- **WhatsApp click-to-chat**: after booking, the customer (and the owner, from each row) gets a WhatsApp
  button with the message already typed. Nothing is sent automatically.
- **Multi-tenant**: every query is filtered by `business_id`; foreign keys also force a booking's service
  and customer to belong to the same business. Tests prove Business A cannot read or change Business B.
- **Security**: bcrypt passwords, JWT access token (15 min) + rotating httpOnly refresh cookie (7 days),
  log out everywhere, rate limits on login / sign-up / booking, security headers, secrets only in `.env`.

## Stack

| Part | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, Framer Motion, React Query, Three.js (landing 3D) |
| Backend | FastAPI, SQLAlchemy 2, Alembic, Pydantic |
| Database | PostgreSQL 16 (`btree_gist` for the no-overlap rule) |
| Auth | JWT + bcrypt |
| Tests | pytest (backend), Vitest (unit), Playwright + axe (end-to-end, accessibility) |
| Deploy | Docker Compose, Caddy (automatic HTTPS), nightly database backups |

## Local setup

Requires Docker Desktop, Python 3.12+ and Node 22+.

```bash
cp .env.example .env        # then set real values (SECRET_KEY, passwords)
docker compose up -d db     # Postgres on localhost:5433 (creates slotease and slotease_test)
```

### Backend

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate          # Windows (macOS/Linux: source .venv/bin/activate)
pip install -r requirements-dev.txt
alembic upgrade head            # create / update tables
uvicorn app.main:app --reload   # http://localhost:8000/health, API docs at /docs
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
| Glow Salon (parlour, lunch break, closed Monday) | `/glow-salon` | `demo@slotease.app` |
| Dr. Mehta Clinic (lunch + evening break) | `/dr-mehta-clinic` | `clinic.demo@slotease.app` |
| FlexPhysio | `/flexphysio` | `physio.demo@slotease.app` |

Demo password: `demo1234`. Each business gets 30 days of history and the next 7 days booked.

### Frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173 (style guide at /design)
npm run build      # type-check + production build
npx vitest run src # unit tests
```

### End-to-end tests

With the backend running as `RATE_LIMIT_ENABLED=false uvicorn app.main:app --port 8000` and the
frontend on port 5173:

```bash
cd frontend
npx playwright test   # phone + desktop, installed Chrome, resets demo data first
```

## Production (Docker)

```bash
cp .env.prod.example .env.prod      # set passwords, SECRET_KEY, SITE_ADDRESS, PUBLIC_URL, COOKIE_SECURE
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

| Service | What it does |
|---|---|
| `web` | Caddy: serves the built frontend, proxies `/api` to the backend, gets the HTTPS certificate for `SITE_ADDRESS` |
| `backend` | FastAPI; runs `alembic upgrade head` on start |
| `db` | PostgreSQL 16 with a named volume |
| `backup` | `pg_dump` at start-up and every night at 02:30 into `./backups`, keeps the last 14 (restore with `deploy/restore.sh`) |
| `demo-reset` | Re-seeds the three demo businesses at 03:00 |

Locally, set `SITE_ADDRESS=:80` and open `http://localhost`. On a server, set it to your domain
(e.g. `slotease.in`) and point the domain's DNS at the server; Caddy handles HTTPS.

## Database tables

All times are stored in UTC (`timestamptz`); each business has its own timezone for display and slots.

| Table | Key columns | Rules |
|---|---|---|
| `businesses` | `id`, `name`, `slug` (unique, the booking link), `phone`, `plan`, `timezone`, `theme` (JSON: colour, font, logo, type) | The tenant. Deleting it cascades to everything below. |
| `users` | `id`, `business_id`, `email` (unique, lower-case), `password_hash` (bcrypt), `role` (`owner`/`staff`), `token_version` | Bumping `token_version` signs the user out everywhere. |
| `services` | `id`, `business_id`, `name`, `duration_min` (5–480), `price` (≥ 0, 2 decimals), `is_active` | A service with past bookings is hidden instead of deleted. |
| `working_hours` | `id`, `business_id`, `weekday` (0 = Monday), `open_time`, `close_time` | Up to 3 sessions a day; `EXCLUDE` constraint stops sessions on the same day overlapping. |
| `customers` | `id`, `business_id`, `name`, `phone` (E.164) | Unique per business by phone; re-booking updates the name. |
| `appointments` | `id`, `business_id`, `service_id`, `customer_id`, `reference` (`APT-YYYYMMDD-NNNN`), `start_time`, `end_time`, `status` (`booked`/`completed`/`cancelled`/`no_show`), `note`, `notify_status` | **Double-booking guards:** partial unique index on (`business_id`, `start_time`) for active bookings, and an `EXCLUDE USING gist` constraint so no two active bookings of a business overlap. Composite foreign keys keep service and customer in the same business. |

Migrations live in `backend/alembic/versions` (`0001` schema, `0002` token version, `0003` working-hour
sessions, `0004` appointment note).

## API endpoints

Base path `/api/v1` (except `/health`). Errors always look like `{"error": "CODE", "message": "..."}`.
Interactive docs: `http://localhost:8000/docs`.

### Public (no login)

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Service and database status (`503` if the database is down) |
| GET | `/public/{slug}` | Business name, phone, timezone, theme, weekly hours, booking window |
| GET | `/public/{slug}/services` | Active services with duration and price |
| GET | `/public/{slug}/slots?service_id=&date=YYYY-MM-DD` | Free start times for that service on that day (`is_open` flag) |
| POST | `/public/{slug}/bookings` | Book: `{service_id, start_time, name, phone, note?}` → `201` with booking ID and WhatsApp link; `409 SLOT_TAKEN`, `422 SLOT_UNAVAILABLE` / `INVALID_DATE` |

### Auth

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Create business + owner, returns access token, sets refresh cookie |
| POST | `/auth/login` | Email + password → access token + refresh cookie (generic error on failure) |
| POST | `/auth/refresh` | New access token from the refresh cookie (rotated; needs the CSRF header) |
| POST | `/auth/logout` | Revokes all sessions of the user |
| GET | `/auth/me` | Current user and business |

### Owner (Bearer token; always scoped to the owner's business)

| Method | Path | Purpose |
|---|---|---|
| GET / PATCH | `/business` | Read / update name, slug, phone, timezone, theme |
| GET / POST | `/services` | List / add services |
| GET / PATCH / DELETE | `/services/{id}` | Read / edit / delete (archives if it has bookings) |
| GET / PUT | `/working-hours` | Read / replace the whole week (sessions per day) |
| GET | `/appointments?date=` or `?from=&to=` | Appointments for a day or range (max 31 days) with a summary |
| PATCH | `/appointments/{id}` | Change status: done, no-show, cancel, or undo (same day only) |
| GET | `/stats?month=YYYY-MM` | Bookings, completed, no-shows, cancelled, no-show rate, revenue, busiest day, by weekday and by day |

Rate limits (per IP): login 10/min, sign-up 5/hour, booking 20/10 min, refresh 30/min → `429` with `Retry-After`.

## Project layout

```
backend/   FastAPI app (app/routers, app/services, app/models, app/schemas), Alembic migrations, tests
frontend/  React app (src/features/landing, booking, auth, dashboard), Playwright tests in e2e/
deploy/    restore.sh for database backups
docker-compose.yml       local Postgres for development
docker-compose.prod.yml  full production stack
```

## Not included yet

- Automatic WhatsApp / SMS / email messages and reminders (needs the WhatsApp Business API or an SMS/email provider)
- Online payment and the paid plan after a free trial (Razorpay planned)
- Separate calendars per staff member, holidays / closed dates

## Credits

Photographs: [Pexels](https://www.pexels.com/) (free to use). Font: Plus Jakarta Sans.
