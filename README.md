# Travel Planning & Booking Platform — Backend (Milestone 1)

A full-stack Travel Planning & Booking Platform that integrates flight booking,
hotel booking, itinerary planning, budgeting, payments, and travel-content
sharing. This repository contains the **NestJS + MongoDB Atlas backend**
(Milestone 1). The Next.js frontend follows in Milestone 2.

Built for **Software Project I, Winter 2026 — German International University,
Faculty of Informatics and Computer Science**.

---

## Table of Contents

1. [Tech Stack](#tech-stack)
2. [Prerequisites](#prerequisites)
3. [Setup](#setup)
4. [Environment Variables](#environment-variables)
5. [Seeding](#seeding)
6. [Running the Application](#running-the-application)
7. [Stripe (Test Mode) Setup](#stripe-test-mode-setup)
8. [API Overview (Swagger)](#api-overview-swagger)
9. [Mandatory Requirements Coverage](#mandatory-requirements-coverage)
10. [Project Structure](#project-structure)
11. [Testing](#testing)
12. [Git & GitHub Workflow](#git--github-workflow)
13. [AI Usage](#ai-usage)
14. [Known Limitations](#known-limitations)
15. [Team & Contributions](#team--contributions)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend framework | NestJS (TypeScript), MVC (Controllers → Services → Schemas) |
| Database | MongoDB Atlas via Mongoose |
| Auth | JWT in httpOnly, Secure, SameSite cookies (ACC-19) |
| Payments | Stripe (test mode) — PaymentIntents, webhooks, Refunds |
| Exchange rates | FXRatesAPI (cached daily in DB, fallback to last cache on failure) |
| API docs | Swagger UI at `/api` |
| Validation | Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) |
| File uploads | Local `/uploads` directory served statically (GEN-08) |

---

## Prerequisites

- **Node.js 18+** (the backend uses the built-in `fetch` API)
- **npm** (or compatible package manager)
- **MongoDB Atlas** connection string (shared team database)
- **Stripe account** (test mode) + **Stripe CLI** for webhook forwarding
- (Optional) **FXRatesAPI** key for live exchange rates

---

## Setup

```bash
# 1. Clone the repository
git clone <repo-url>
cd travel-booking-platform/backend

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env
# Edit .env and fill in the values (see Environment Variables below)

# 4. Seed reference data and admin account
npm run seed

# 5. Start the backend in development mode
npm run start:dev
```

Swagger UI: **http://localhost:3000/api**

---

## Environment Variables

Create a `.env` file in `backend/` with the following keys. The `.env` file is
git-ignored — only `.env.example` (without secrets) is committed.

```dotenv
# Database
MONGODB_URI=<team-mongodb-atlas-connection-string>

# Auth
JWT_SECRET=<long-random-secret>

# Stripe (test mode)
STRIPE_SECRET_KEY=<sk_test_...>
STRIPE_WEBHOOK_SECRET=<whsec_...>   # from `stripe listen`, see Stripe setup

# Platform currency (PAY-04)
PLATFORM_CURRENCY=USD

# Exchange rates (ITN-18)
FX_RATES_API_KEY=<optional>
FX_API_URL=<fx-rates-endpoint>
FX_BASE_CURRENCY=USD

# Server
PORT=3000
```

| Variable | Required | Purpose |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | Signs access/refresh tokens |
| `STRIPE_SECRET_KEY` | Yes | Stripe test-mode secret key |
| `STRIPE_WEBHOOK_SECRET` | Yes | Verifies webhook signatures (PAY-01) |
| `PLATFORM_CURRENCY` | Yes | Single currency for all prices/payments/refunds (PAY-04) |
| `FX_RATES_API_KEY` | Optional | FXRatesAPI credentials (ITN-18) |
| `FX_API_URL` | Optional | Exchange-rate endpoint |
| `FX_BASE_CURRENCY` | Optional | Base currency for FX conversion |
| `PORT` | Optional | HTTP port (default 3000) |

---

## Seeding

`npm run seed` loads the official reference datasets and the seeded admin
account (GEN-12, ACC-18). Admin self-registration is **not** permitted.

Seeded data:
- **8 countries** with currency codes (EGP, AED, GBP, USD, EUR, JPY, SAR)
- **8 cities** (Cairo, Dubai, London, New York, Paris, Tokyo, Riyadh, Frankfurt)
- **8 airports** with IATA codes and IANA time zones (GEN-06)
- **8 attractions**
- **Admin account** (credentials from seed config; change after first login)

> The official reference datasets are the authoritative source and will be used
> during final evaluation. All identifiers must match.

---

## Running the Application

```bash
# Development (watch mode)
npm run start:dev

# Production build
npm run build
npm run start:prod
```

- API base URL: `http://localhost:3000/api`
- Swagger UI: `http://localhost:3000/api`
- Uploaded files: `http://localhost:3000/uploads/...`

---

## Stripe (Test Mode) Setup

Payments use **Stripe test mode** (PAY-01). Card details never reach the backend;
Stripe Elements / PaymentIntents handle them client-side. The backend verifies
payment success via **webhook** before confirming a booking.

### 1. Start the backend

```bash
npm run start:dev
```

### 2. Forward webhooks and capture the signing secret

```bash
# In a second terminal
stripe login                                  # once per machine
stripe listen --forward-to localhost:3000/api/payments/webhook --all-snapshot
```

Copy the printed `whsec_...` value into `.env` as `STRIPE_WEBHOOK_SECRET`,
then **restart the backend** so it picks up the new secret.

### 3. Test cards

- Success: `4242 4242 4242 4242`, any future expiry, any CVC
- Decline: `4000 0000 0000 0002`

### 4. End-to-end flow

**Flight booking:**
1. `POST /api/flights/search` → pick flight + cabin
2. `POST /api/flight-bookings/hold` → `Pending Payment`, 10-min hold (FLT-22)
3. `POST /api/bookings/flight/:id/accept-policies` → timestamp stored (PAY-02)
4. `POST /api/payments` → returns `clientSecret`
5. Pay with test card → Stripe sends `payment_intent.succeeded`
6. Backend webhook verifies signature → booking `Confirmed`, reference +
   e-ticket generated, notification sent (FLT-23)
7. `POST /api/flight-bookings/:id/cancel` with `{"confirmed": true}` → refund
   computed from airline tiers (FLT-09), issued via Stripe Refunds (PAY-03)

**Hotel booking:**
1. `GET /api/hotels/search` → pick hotel + room(s)
2. `POST /api/hotel-bookings` → atomic multi-room hold, `Pending Payment`,
   10-min hold (HTL-18)
3. `POST /api/bookings/hotel/:id/accept-policies`
4. `POST /api/payments` → pay → webhook → `Confirmed` (HTL-17)
5. `POST /api/hotel-bookings/:id/cancel` with `{"confirmed": true}` → refund
   from hotel tiers (HTL-10) on full total (PAY-03)

**Hold expiry:** if payment is not completed within 10 minutes, the booking
becomes `Expired` and inventory is released (FLT-22 / HTL-18).

> Give teammates the `stripe listen ...` command so each person can capture
> their own `whsec_...` for local testing.

---

## API Overview (Swagger)

All endpoints are under `/api` and organized by tag in Swagger UI. Endpoints
are documented with request/response schemas, validation rules, and requirement
IDs for traceability.

| Tag | Representative Endpoints |
|---|---|
| Auth | `/api/auth/register`, `/login`, `/logout`, `/me`, `/change-password` |
| Users | `/api/users/me` |
| Admin | `/api/admin/moderators`, `/accounts`, `/bookings`, `/reports`, `/audit-logs` |
| Airlines | `/api/airlines` |
| Airports | `/api/airports` (read-only, seeded) |
| Flights | `/api/flights/search`, `/api/flights/:id`, `/api/flights/:id/cabins` |
| Flight Bookings | `/api/flight-bookings/hold`, `/api/flight-bookings`, `/cancel`, `/e-ticket` |
| Hotels | `/api/hotels/search`, `/api/hotels/:id`, `/rooms`, `/availability`, `/policies` |
| Rooms | `/api/hotels/:id/rooms` |
| Hotel Bookings | `/api/hotel-bookings`, `/cancel`, `/review` |
| Reviews | `/api/reviews/:id`, `/api/hotels/:id/reviews` |
| Payments | `/api/payments`, `/retry`, `/webhook` |
| Refunds | `/api/refunds/:id` |
| Booking Policies | `/api/bookings/:type/:id/policies`, `/accept-policies` (PAY-02) |
| Itineraries | `/api/itineraries`, `/days`, `/activities`, `/budgets`, `/transport-costs`, `/budget-summary`, `/clone` |
| Public Itineraries | `/api/itineraries/public/search`, `/api/itineraries/public/:id` |
| Posts | `/api/posts`, `/comments`, `/like`, `/images` |
| Comments | `/api/comments/:id` |
| Tags | `/api/tags/:tag/posts` |
| Authors | `/api/authors/:id` |
| Reports | `/api/reports` (GEN-09) |
| Uploads | `/api/uploads` (GEN-08) |

**Booking lifecycle (GEN-11):**
`Pending Payment → Confirmed → Completed`, with
`Pending Payment → Expired` (hold timeout) and
`Confirmed → Cancelled` (user or provider cancellation) as the only other
transitions.

**Security (ACC-19):** Tokens are issued as httpOnly, Secure, SameSite cookies.
The frontend obtains the current user from `/api/auth/me`. No tokens or
credentials are stored in `localStorage` or `sessionStorage`.

---

## Mandatory Requirements Coverage

All mandatory requirements from the official requirements sheet are implemented:

- **Accounts & Admin:** ACC-01, ACC-04–ACC-06, ACC-07a, ACC-08–ACC-19
- **Flights:** FLT-01–FLT-06, FLT-08, FLT-09, FLT-11, FLT-12, FLT-15, FLT-17,
  FLT-19, FLT-21–FLT-23, FLT-25, FLT-26, FLT-29, FLT-30
- **Hotels:** HTL-01–HTL-06, HTL-08–HTL-12, HTL-15–HTL-18, HTL-20–HTL-24
- **Payments & Policies:** PAY-01–PAY-04
- **Itineraries:** ITN-01, ITN-03, ITN-05, ITN-07–ITN-10, ITN-12, ITN-14,
  ITN-16, ITN-18, ITN-20, ITN-21, ITN-25, ITN-26
- **Blog:** BLG-01–BLG-12
- **Cross-cutting:** GEN-01–GEN-17


> The official Excel requirements workbook remains the authoritative source for
> individual business rules and acceptance criteria.

---

## Project Structure

```
travel-booking-platform/
├── backend/
│   ├── src/
│   │   ├── common/                 # uploads, guards, decorators, shared utilities
│   │   ├── modules/
│   │   │   ├── auth/               # registration, login, logout, tokens
│   │   │   ├── users/              # profile management
│   │   │   ├── admin/              # moderators, suspensions, audit, moderation
│   │   │   ├── reports/            # content reporting (GEN-09)
│   │   │   ├── airlines/           # airline profiles
│   │   │   ├── flights/            # airports, flights, cabins, search
│   │   │   ├── flight-bookings/    # holds, booking, cancel, e-ticket
│   │   │   ├── hotel/              # hotel + room management
│   │   │   ├── hotel-bookings/     # booking, cancel, reviews
│   │   │   ├── payments/           # payments, refunds, policies, webhook
│   │   │   ├── itineraries/        # itineraries, days, activities, budgets, FX
│   │   │   └── blog/               # posts, comments, likes, tags, authors
│   │   ├── app.module.ts
│   │   ├── app.controller.ts
│   │   ├── main.ts                 # ValidationPipe, rawBody, cookies, Swagger
│   │   └── swagger.ts              # Swagger config (tagsSorter, persistAuthorization)
│   ├── docs/
│   │   └── api/                    # per-feature API guides
│   ├── uploads/                    # served statically (git-ignored contents)
│   ├── AI_PROMPTS.txt              # AI usage log (see AI Usage)
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   └── README.md                   # this file
├── frontend/                       # Next.js (Milestone 2 — not yet implemented)
└── docs/
    └── requirements/               # official requirements workbook
```

---

## Testing

- **Swagger UI** is the primary evaluation surface for Milestone 1. Use
  `persistAuthorization` to keep JWTs between reloads.
- **Smoke test per domain** via Swagger: Auth → Flights → Hotels → Itineraries
  → Posts → Admin → Reports.
- **Stripe end-to-end** per the [Stripe setup](#stripe-test-mode-setup) section
  (flight + hotel booking, then cancellation + refund).
- **Hold expiry:** create a hold, wait >10 minutes, confirm the booking becomes
  `Expired` and inventory is released.
- **Concurrency:** concurrent hold/booking requests must never oversell seats or
  overlap room inventory (FLT-22 / HTL-18).
- **Ownership (ACC-11):** User A must receive 403/404 when accessing User B's
  bookings or private itineraries.

---

## Git & GitHub Workflow

- **Long-lived branches:** `main` (stable releases) and `develop` (integration).
- **Feature branches:** `feature/<requirement-id>-<description>`,
  `fix/...`, `refactor/...`, `docs/...` — created from the latest `develop`.
- **Pull requests:** meaningful title/description, reference requirement IDs,
  reviewed by the team leader before merge into `develop`.
- **Commit messages:** Conventional Commits, e.g.
  `feat(flights): implement search [FLT-11]`.
- **Milestone release:** `develop → main`.
- **Secrets:** `.env` is never committed; only `.env.example` is tracked.

---

## AI Usage

Generative AI tools were used responsibly and transparently, per the course AI
Usage Policy. All prompts that materially contributed to the project are
recorded in [`AI_PROMPTS.txt`](./AI_PROMPTS.txt), including the tool, the related
requirement ID, the prompt, and how the output was used. AI-generated output was
reviewed before integration, and all submitted code is understood and owned by
the team.

---

## Known Limitations

- Moderator re-assignment does not detach the previous moderator from their
  provider (documented; not blocking Milestone 1 acceptance).
- CORS / Next.js integration is deferred to Milestone 2.
- Stripe test mode only; no live-mode handling.
- `PORT` is read from environment; default 3000.

---

## Team & Contributions

| Member | Scope |
|---|---|
| Tasneem (Team Lead) | Auth (ACC-01, 04, 06, 08, 11, 19), seeds (GEN-12, ACC-18), reports (GEN-09), cross-cutting validation (GEN-13), Swagger setup, integration |
| Malak | Admin (ACC-05, 07a, 09, 10, 12–17), audit logs (GEN-07), report resolution (GEN-10) |
| Salma | Flights management (FLT-01–06, 08, 09, 30), validation (GEN-02), CSV export (FLT-29) |
| Valen | Flight booking (FLT-11, 12, 15, 17, 19, 21–23, 25, 26), lifecycle (GEN-11) |
| Layla | Hotels management (HTL-01–06, 08–10, 12), pagination (GEN-05), timezones (GEN-06) |
| Farah | Hotel booking (HTL-11, 15–18, 20–24), payments/Stripe (PAY-01–04) |
| Mohamed | Itineraries (ITN-01–26) |
| Ahmed | Blog (BLG-01–12), notifications (GEN-01), confirmation guards (GEN-03, 04) |

See `docs/api/` for per-feature API guides (e.g.
[`docs/api/valen-phase3-flights.md`](./docs/api/valen-phase3-flights.md) for the
flight search and booking API guide).

---

## License
Academic project. Not for commercial use.