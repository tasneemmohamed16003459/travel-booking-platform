# Travel Planning & Booking Platform

A full-stack Travel Planning & Booking Platform that integrates flight booking, hotel booking, itinerary planning, budgeting, payments, and travel-content sharing.

Built for **Software Project I, Winter 2026 — German International University, Faculty of Informatics and Computer Science**.

- **Backend (Milestone 1):** NestJS + MongoDB Atlas
- **Frontend (Milestone 2):** Next.js (App Router) + Tailwind CSS

---

## Table of Contents

1. [Tech Stack](#tech-stack)
2. [Prerequisites](#prerequisites)
3. [Setup & Running Locally](#setup--running-locally)
4. [Environment Variables](#environment-variables)
5. [Seeding](#seeding)
6. [Stripe (Test Mode) Setup](#stripe-test-mode-setup)
7. [API Overview (Swagger)](#api-overview-swagger)
8. [Mandatory Requirements Coverage](#mandatory-requirements-coverage)
9. [Project Structure](#project-structure)
10. [Testing](#testing)
11. [Evaluation Test Accounts](#evaluation-test-accounts)
12. [Git & GitHub Workflow](#git--github-workflow)
13. [AI Usage](#ai-usage)
14. [Team & Contributions](#team--contributions)

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js (App Router, TypeScript), Tailwind CSS, dnd-kit, Stripe Elements |
| **Backend** | NestJS (TypeScript), MVC pattern |
| **Database** | MongoDB Atlas via Mongoose |
| **Auth** | JWT in httpOnly, Secure, SameSite cookies (ACC-19) |
| **Payments** | Stripe (test mode) — PaymentIntents, webhooks, Refunds |
| **Exchange rates** | FXRatesAPI (cached daily in DB, fallback to last cache) |
| **API docs** | Swagger UI at `/api` |
| **Validation** | Global `ValidationPipe` (whitelist, forbidNonWhitelisted, transform) |
| **File uploads** | Local `/uploads` directory served statically |

---

## Prerequisites

- **Node.js 18+** (backend uses built-in `fetch`)
- **npm** (or compatible package manager)
- **MongoDB Atlas** connection string (shared team database)
- **Stripe account** (test mode) + Stripe CLI for local webhook forwarding
- (Optional) **FXRatesAPI** key for live exchange rates

---

## Setup & Running Locally

You need **two terminals** open: one for the backend, one for the frontend.

### Terminal 1: Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit .env and fill in the values (see Environment Variables below)
npm run seed
npm run start:dev
```

- Backend runs on `http://localhost:3000`
- Swagger UI is at `http://localhost:3000/api`

### Terminal 2: Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
# Edit .env.local (see Environment Variables below)
npm run dev
```

- Frontend runs on `http://localhost:3001`

---

## Environment Variables

### Backend (`backend/.env`)

```dotenv
# Database
MONGODB_URI=<team-mongodb-atlas-connection-string>

# Auth
JWT_SECRET=<long-random-secret>

# Stripe (test mode)
STRIPE_SECRET_KEY=<sk_test_...>
STRIPE_WEBHOOK_SECRET=<whsec_...>   # from `stripe listen`

# Platform currency (PAY-04, CFG)
PLATFORM_CURRENCY=EGP

# Exchange rates (ITN-18)
FX_RATES_API_KEY=<optional>
FX_API_URL=<fx-rates-endpoint>
FX_BASE_CURRENCY=EGP

# Server
PORT=3000
```

### Frontend (`frontend/.env.local`)

```dotenv
# URL of the NestJS backend (no trailing slash)
NEXT_PUBLIC_API_URL=http://localhost:3000

# Stripe Publishable Key (same account as the backend)
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

---

## Seeding

`npm run seed` (in the backend) loads the official reference datasets and the seeded admin account (GEN-12, ACC-18). Admin self-registration is not permitted.

Seeded data:

- **8 countries** with currency codes (EGP, AED, GBP, USD, EUR, JPY, SAR)
- **8 cities** and **8 airports** with IATA codes and IANA time zones
- **8 attractions**
- **Admin account** (`admin@eval.com`)

**Evaluation seed** — for the final evaluation, run:

```bash
cd backend
npm run seed:eval        # creates accounts, airlines, hotels, flights, baseline bookings
npm run reset:timers     # re-applies the 15-min lock on u4@eval.com, etc.
```

---

## Stripe (Test Mode) Setup

Payments use Stripe test mode (PAY-01). Card details never reach the backend; Stripe Elements handle them client-side. The backend verifies payment success via webhook before confirming a booking.

### Forward webhooks locally

```bash
# In a third terminal
stripe login
stripe listen --forward-to localhost:3000/api/payments/webhook --all-snapshot
```

Copy the printed `whsec_...` value into `backend/.env` as `STRIPE_WEBHOOK_SECRET`, then **restart the backend**.

### Test cards

- **Success:** `4242 4242 4242 4242`, any future expiry, any CVC
- **Decline:** `4000 0000 0000 0002`

---

## API Overview (Swagger)

All endpoints are under `/api` and organized by tag in Swagger UI. Endpoints are documented with request/response schemas, validation rules, and requirement IDs.

| Tag | Representative Endpoints |
|---|---|
| Auth | `/api/auth/register`, `/login`, `/logout`, `/me`, `/change-password` |
| Users | `/api/users/me` |
| Admin | `/api/admin/accounts`, `/bookings`, `/reports`, `/audit-logs` |
| Flights | `/api/flights/search`, `/api/flights/:id`, `/cabins` |
| Flight Bookings | `/api/flight-bookings/hold`, `/cancel`, `/e-ticket` |
| Hotels | `/api/hotels/search`, `/api/hotels/:id`, `/rooms`, `/availability` |
| Hotel Bookings | `/api/hotel-bookings`, `/cancel`, `/review` |
| Payments | `/api/payments`, `/webhook` |
| Refunds | `/api/refunds/:id` |
| Itineraries | `/api/itineraries`, `/days`, `/activities`, `/budgets`, `/clone` |
| Blog | `/api/posts`, `/comments`, `/like`, `/images` |
| Notifications | `/api/notifications`, `/unread-count` |

**Security (ACC-19):** Tokens are issued as httpOnly, Secure, SameSite cookies. The frontend obtains the current user from `/api/auth/me`. No tokens or credentials are stored in `localStorage` or `sessionStorage`.

---

## Mandatory Requirements Coverage

All mandatory requirements from the official requirements sheet are implemented, plus selected bonus features:

- **Accounts & Admin:** ACC-01 to ACC-19, GEN-03, GEN-07
- **Flights:** FLT-01 to FLT-30
- **Hotels:** HTL-01 to HTL-24
- **Payments & Policies:** PAY-01 to PAY-04
- **Itineraries:** ITN-01 to ITN-26
- **Blog:** BLG-01 to BLG-12
- **Cross-cutting:** GEN-01 to GEN-17
- **Bonus:** HTL-26 (Moderator replies), ITN-27/28 (PDF export), BLG-13 (Attach itinerary), BON-01 (Admin analytics), BON-02 (Favourites).

---

## Project Structure

```
travel-booking-platform/
├── backend/
│   ├── src/
│   │   ├── common/                 # uploads, guards, decorators
│   │   ├── modules/                # auth, users, admin, flights, hotels, etc.
│   │   ├── main.ts                 # ValidationPipe, rawBody, cookies
│   │   └── swagger.ts              # Swagger configuration
│   ├── docs/api/                   # per-feature API guides
│   └── AI_PROMPTS.txt              # AI usage log
├── frontend/
│   ├── src/
│   │   ├── app/                    # App Router (public, auth, dashboard, admin, moderator)
│   │   ├── components/             # UI components (Button, Input, Card, Modal, etc.)
│   │   ├── hooks/                  # useAuth, useSessionExpiry
│   │   └── lib/                    # API clients, formatters, validation
│   └── AI_PROMPTS.txt              # AI usage log
└── README.md                       # this file
```

---

## Testing

- **Swagger UI** is the primary evaluation surface for the backend. Use `persistAuthorization` to keep JWTs between reloads.
- **Stripe end-to-end:** Book a flight/hotel → accept policies → pay with `4242` → verify booking is `Confirmed` → cancel → verify refund.
- **Hold expiry:** Create a hold, wait >10 minutes, confirm the booking becomes `Expired` and inventory is released.
- **Concurrency:** Concurrent hold/booking requests must never oversell seats or overlap room inventory.
- **Ownership (ACC-11):** User A must receive 403/404 when accessing User B's bookings or private itineraries.

---

## Evaluation Test Accounts

For the final evaluation, the following test accounts have been seeded. **The password for all accounts is `Password123!`**. The platform currency is set to **EGP**.

| Role | Name | Email | Status |
| :--- | :--- | :--- | :--- |
| **Admin** | Eval Admin | `admin@eval.com` | Active |
| **Traveler** | Main Traveler (U1) | `u1@eval.com` | Active |
| **Traveler** | Second Traveler (U2) | `u2@eval.com` | Active |
| **Traveler** | Suspended (U3) | `u3@eval.com` | Suspended |
| **Traveler** | Locked (U4) | `u4@eval.com` | Locked |
| **Traveler** | Disposable (U5) | `u5@eval.com` | Deactivated |
| **Traveler** | Suspension Target (U6) | `u6@eval.com` | Active |
| **Traveler** | Reset Target (U7) | `u7@eval.com` | Active |
| **Airline Mod** | Mod Airline 1 (M1) | `m1@eval.com` | Active |
| **Airline Mod** | Mod Airline 2 (M2) | `m2@eval.com` | Active |
| **Hotel Mod** | Mod Hotel 1 (M3) | `m3@eval.com` | Active |
| **Hotel Mod** | Mod Hotel 2 (M4) | `m4@eval.com` | Active |
| **Airline Mod** | Mod Airline 4 (M5) | `m5@eval.com` | Active |

### Evaluation Timing (re-applied before slot)

The following short-lived states are **re-created via `npm run reset:timers` 15 minutes before the evaluation** because they expire too quickly to persist:

| State | Entity | TTL |
|---|---|---|
| Login lock | `u4@eval.com` | 15 min |
| Inactive session | `u2@eval.com` cookie | 30 min |
| Pending hold | `HOLD-F5` on flight F5 | 10 min |

---

## Git & GitHub Workflow

- **Long-lived branches:** `main` (stable releases) and `develop` (integration).
- **Feature branches:** `feature/<requirement-id>-<description>`, `fix/...`, `refactor/...`, `docs/...`.
- **Pull requests:** meaningful title/description, reference requirement IDs, reviewed by the team leader.
- **Commit messages:** Conventional Commits, e.g. `feat(flights): implement search [FLT-11]`.
- **Secrets:** `.env` is never committed; only `.env.example` is tracked.

---

## AI Usage

Generative AI tools were used responsibly and transparently, per the course AI Usage Policy. All prompts that materially contributed to the project are recorded in `AI_PROMPTS.txt`, including the tool, the related requirement ID, the prompt, and how the output was used. AI-generated output was reviewed before integration.

---

## Team & Contributions

| Member | Scope |
|---|---|
| **Tasneem (Team Lead)** | Auth (ACC-01, 04, 06, 08, 11, 19), seeds (GEN-12, ACC-18), reports (GEN-09), cross-cutting validation (GEN-13), Swagger setup |
| **Malak** | Admin (ACC-05, 07a, 09, 10, 12–17), audit logs (GEN-07), report resolution (GEN-10) |
| **Salma** | Flights management (FLT-01–06, 08, 09, 30), validation (GEN-02), CSV export (FLT-29) |
| **Valen** | Flight booking (FLT-11, 12, 15, 17, 19, 21–23, 25, 26), lifecycle (GEN-11) |
| **Layla** | Hotels management (HTL-01–06, 08–10, 12), pagination (GEN-05), timezones (GEN-06) |
| **Farah** | Hotel booking (HTL-11, 15–18, 20–24), payments/Stripe (PAY-01–04), Bonus features |
| **Mohamed** | Itineraries (ITN-01–26), final QA polish |
| **Ahmed** | Blog (BLG-01–12), notifications (GEN-01), confirmation guards (GEN-03, 04) |

---

## License

Academic project. Not for commercial use.
