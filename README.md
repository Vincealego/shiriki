# ♻️ Shiriki: Community Library of Things

**Borrow it. Don't buy it.** Shiriki (Swahili for _"share / take part"_) is a neighbourhood lending library for **things**: drills, ladders, tents, projectors, sewing machines, baby car seats. Members borrow what they need for a few days instead of buying something that would sit idle for months. Stewards (volunteers) run the shelf, check items in and out, and manage the community workspaces (a Repair Café bench, a woodwork shop, a sewing studio).

|                            | URL                                                            |
| -------------------------- | -------------------------------------------------------------- |
| 🌐 **Live app (frontend)** | **https://client-lemon-sigma-89.vercel.app**                   |
| ⚙️ **Live API (backend)**  | **https://api-rouge-zeta-32.vercel.app/health**                |
| 💻 Repository              | https://github.com/Vincealego/shiriki                          |
| 📄 **Submission doc (Google Doc)** | https://docs.google.com/document/d/1FIL5P-uqqGYS-eA9wX8Mr9HeTCKz_BZGbRh3XE9yYGY/edit?usp=sharing |
| 🎤 **Demo slides** | https://docs.google.com/presentation/d/1a6FBxiPC_Z03i__fsYxztMPmU2CSoAbhNAIhXN52OCY/edit?usp=sharing |
| 📮 Postman collection      | [`docs/postman_collection.json`](docs/postman_collection.json) |
| 🚀 Deployment notes        | [`DEPLOYMENT.md`](DEPLOYMENT.md)                               |
| 👥 Contributions           | [`CONTRIBUTIONS.md`](CONTRIBUTIONS.md)                         |

> Both the frontend and the API run on Vercel; the database is on Neon. Log in with the demo accounts below.

### 🧪 Tests at a glance
[![CI](https://github.com/Vincealego/shiriki/actions/workflows/ci.yml/badge.svg)](https://github.com/Vincealego/shiriki/actions/workflows/ci.yml) **135 automated tests**, run on every pull request. Full breakdown: **[TESTING.md](TESTING.md)**

| Riskiest logic | Unit tests | End-to-end tests |
|---|---|---|
| Borrowing + late fees | [borrow-requests.service.spec.ts](api/src/borrow-requests/borrow-requests.service.spec.ts), [fine.util.spec.ts](api/src/borrow-requests/fine.util.spec.ts) | [borrowing.e2e-spec.ts](api/test/borrowing.e2e-spec.ts) |
| Waitlist + notifications | [waitlist.service.spec.ts](api/src/waitlist/waitlist.service.spec.ts) | [waitlist.e2e-spec.ts](api/test/waitlist.e2e-spec.ts) |
| Workspace booking conflicts | [bookings.service.spec.ts](api/src/bookings/bookings.service.spec.ts) | [booking-conflicts.e2e-spec.ts](api/test/booking-conflicts.e2e-spec.ts) |
| Role checks | [roles.guard.spec.ts](api/src/auth/roles.guard.spec.ts) | [auth-roles.e2e-spec.ts](api/test/auth-roles.e2e-spec.ts) |

---

## 🌍 The SDG we're addressing: SDG 12, Responsible Consumption & Production

Households buy many tools and appliances that get used only a handful of times. Every one of those purchases carries the raw materials, manufacturing emissions and eventual e-waste of a whole product. Sharing one well-maintained item across a neighbourhood attacks this directly. Shiriki contributes to:

- **Target 12.5**: substantially reduce waste generation through prevention and reuse. Fewer duplicate purchases means less to throw away, and the Repair Café bench and sewing studio help people repair instead of replace.
- **Target 12.8**: give people the information and awareness to live sustainably. Every item page shows the CO₂e and money saved by borrowing it, and the home page shows the community's running total.
- Secondary: **SDG 11** (sustainable communities): shared community infrastructure, and neighbours meeting at the workspaces.

### Course concepts demonstrated (Weeks 1–5 → Shiriki)

The capstone asks for an SDG-aligned app that shows the skills from the course. Each Week 1–5 building block appears in Shiriki:

| Course building block     | In Shiriki                                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Catalog browsing / search | **Item catalog**: search by name, brand, description or asset tag; category and "available now" filters; pagination |
| Auth                      | Members and **Stewards** (JWT, role-based guards)                                                                   |
| Reading list              | **Saved items**: a per-member "save for later" list, stored server-side                                             |
| Borrow request tracking   | **Loans**: _Requested → On loan → Returned_, 7-day loans, due dates, **late fees** (the fine calculation)           |
| Space booking             | **Workspace booking**: Repair Café bench, woodwork shop, sewing studio, community room; server-side overlap check   |
| Admin routes              | **Steward routes**: manage the shelf, approve and check in loans, all bookings, all waitlists                       |
| Advanced feature          | **Waitlist for high-demand items** (details below)                                                                  |
| _Extra, for the SDG_      | **Impact tracker**: kg CO₂e avoided and KES saved, per community and per member                                     |

### Demo accounts (seeded)

All passwords are `Password123!`

| Role    | Email                  | What to try                                                                                         |
| ------- | ---------------------- | --------------------------------------------------------------------------------------------------- |
| Steward | `steward@shiriki.test` | Approve Brian's projector request, mark the _Pressure Washer_ returned, see the waitlists           |
| Member  | `amina@shiriki.test`   | Join the _Pressure Washer_ waitlist, see her overdue _Step Ladder_ late fee and her personal impact |
| Member  | `brian@shiriki.test`   | Has the only _Pressure Washer_ out on loan                                                          |

---

## Features

**Members**

- **Catalog:** 19 seeded items across 9 categories (Tools & DIY, Garden, Camping, Events, Kitchen, Sewing & Repair, Kids & Baby…). Debounced search, filters in the URL (shareable, survive refresh).
- **Item page:** availability, condition, asset tag, loan period, the **impact of borrowing it** ("saves about 40 kg CO₂e and KES 22,000"), and the right action for the situation: borrow, join waitlist, or claim a held item.
- **Saved items:** a server-side save-for-later list that follows you across devices.
- **My loans:** status of every request, due dates, overdue warnings, late fees, and **your personal impact**.
- **Workspace booking:** hourly availability grid, bookings of 1 to 4 hours, cancel your own. Double-booking is blocked by the server.
- **Waitlist:** see below.

**Stewards (role-protected)**

- Manage the shelf: add, edit and delete items, including condition, replacement value and CO₂e-per-loan. Unit counts stay consistent with items on loan.
- Approve or reject loan requests and mark items returned. The late fee is calculated on the backend.
- See and cancel any workspace booking, filtered by date.
- See every active waitlist queue.

### ⭐ Advanced feature: waitlist for high-demand items

Popular items (there's one pressure washer for the whole neighbourhood) need fair, first-come-first-served access.

1. When every unit is out, a member **joins the waitlist** and sees their position (_"You are #2"_).
2. When a unit comes back (or a request is rejected, or someone leaves the queue), the **first person in line is notified** and the item is **held for them for 48 hours**. A badge appears in their navbar and on the item page.
3. Nobody can jump the queue and take a held item. When the holder requests it, their entry becomes _Fulfilled_.
4. If the hold expires, it **passes automatically to the next person**. Expiry is checked whenever the waitlist is read, so it needs no cron job and works even on free hosting that sleeps.

Lifecycle: `WAITING → NOTIFIED → FULFILLED`, with `EXPIRED` and `CANCELLED` as exits. Code: [`api/src/waitlist/waitlist.service.ts`](api/src/waitlist/waitlist.service.ts)

### 🌱 Impact methodology (be ready to explain this)

Each item stores two numbers that a steward enters:

- `replacementValue`: roughly what buying it new costs (KES).
- `co2PerLoanKg`: an **estimate** of the embodied emissions avoided when one purchase is replaced by a loan.

Every loan that actually went out (`APPROVED` or `RETURNED`) adds both numbers to the totals. Requested or rejected loans count for nothing. Code: [`api/src/impact/impact.util.ts`](api/src/impact/impact.util.ts), a pure function with its own unit tests.

> ⚠️ The seeded CO₂e figures are **illustrative placeholders**, not measured values. For a real deployment, replace them with figures from manufacturers' product carbon footprints or a lifecycle-assessment database, and treat "one loan = one avoided purchase" as an upper-bound assumption. Saying this honestly in the demo is a strength, not a weakness.

---

## Tech stack

| Layer    | Tech                                                                           |
| -------- | ------------------------------------------------------------------------------ |
| Backend  | NestJS 11, TypeScript, Passport JWT, class-validator                           |
| Database | PostgreSQL + Prisma 7 (with the `@prisma/adapter-pg` driver adapter)           |
| Frontend | React 19, React Router 7, Vite, plain CSS with design tokens                   |
| Testing  | Jest + Supertest (API unit and e2e), Vitest + Testing Library (client)         |
| CI       | GitHub Actions: runs every test against a real Postgres on each PR             |
| Hosting  | Vercel (API as a serverless function, and the React client), Neon (PostgreSQL) |

## Project structure

```
shiriki/
├── api/                      NestJS backend
│   ├── prisma/               schema.prisma, migrations/, seed.ts
│   ├── src/
│   │   ├── auth/             JWT login/register, JwtAuthGuard, RolesGuard, @Roles()
│   │   ├── items/            catalog CRUD + search/pagination
│   │   ├── categories/  spaces/  wishlist/
│   │   ├── borrow-requests/  loan lifecycle + fine.util.ts (late fees)
│   │   ├── bookings/         workspace bookings + overlap/conflict check
│   │   ├── waitlist/         ⭐ advanced feature
│   │   ├── impact/           🌍 SDG 12 impact metrics
│   │   └── app.setup.ts      ValidationPipe + CORS (shared by main.ts and e2e tests)
│   └── test/                 *.e2e-spec.ts (real HTTP against a test DB)
├── client/                   React frontend
│   └── src/{components,pages,pages/admin,context,lib}
├── docs/                     API.md, postman_collection.json, screenshots/, team guides
├── .github/workflows/ci.yml
├── README.md  DEPLOYMENT.md  CONTRIBUTIONS.md
```

## Setup (local)

**Prerequisites:** Node 20+ and PostgreSQL 14+ (local install, Docker, or a free Neon database).

```bash
git clone https://github.com/Vincealego/shiriki.git
cd shiriki

# --- Backend ---
cd api
cp .env.example .env            # then edit DATABASE_URL and JWT_SECRET
npm install
npx prisma migrate deploy       # create tables
npx prisma db seed              # demo items, workspaces, members, loan history
npm run start:dev               # http://localhost:3000  (GET /health)

# --- Frontend (new terminal) ---
cd client
cp .env.example .env            # VITE_API_URL=http://localhost:3000
npm install
npm run dev                     # http://localhost:5173
```

Quick Postgres via Docker:
`docker run --name shiriki-db -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres:16`, then create the `shiriki_dev` and `shiriki_test` databases.

### Environment variables (`api/.env`)

| Variable              | Default                 | Notes                                                       |
| --------------------- | ----------------------- | ----------------------------------------------------------- |
| `DATABASE_URL`        | –                       | Postgres connection string                                  |
| `JWT_SECRET`          | –                       | Must be identical wherever tokens are issued/verified       |
| `JWT_EXPIRES_IN`      | `1d`                    |                                                             |
| `CORS_ORIGIN`         | `http://localhost:5173` | Comma-separated list allowed; set to the Vercel URL in prod |
| `FINE_PER_DAY`        | `50`                    | Late fee per calendar day (KES)                             |
| `LOAN_DAYS`           | `7`                     | Loan length on approval                                     |
| `WAITLIST_HOLD_HOURS` | `48`                    | How long a returned item is held for the next member        |

## Testing

```bash
cd api
npm test                 # 58 unit tests (mocked PrismaService, no DB needed)
npm run test:cov         # with coverage
cp .env.test.example .env.test   # point at a separate shiriki_test database
npm run test:e2e         # 66 e2e tests: real HTTP + real DB

cd ../client
npm test                 # 11 component/helper tests
```

What's covered (the riskiest logic, as the brief asks):

| Risk                            | Unit tests                                                                                              | E2E tests                                                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **Role checks**                 | `roles.guard.spec.ts`                                                                                   | `auth-roles.e2e-spec.ts`: no token → 401, member → 403 on every steward route, steward → 201, users can't self-promote to steward |
| **Booking conflicts**           | `bookings.service.spec.ts`: overlap query, opening hours, 4h max, past dates                            | `booking-conflicts.e2e-spec.ts`: 5 overlap shapes rejected (409); back-to-back, other space, other day allowed; cancelled slot reusable    |
| **Late-fee (fine) calculation** | `fine.util.spec.ts`: on time, 1 minute past midnight, early return, month and year boundaries, rounding | `borrowing.e2e-spec.ts`: 2 days late → KES 100 stored on return                                                             |
| **Waitlist**                    | `waitlist.service.spec.ts`: FIFO, hold window, expiry, one hold per free unit                           | full queue → return → hold → queue-jump blocked → borrow → expiry hand-off                                                        |
| **Impact metrics**              | `impact.util.spec.ts`: only real loans count, rounding, never negative                                  | per-member and community totals after a real loan flow                                                                            |
| Catalog / saved items           |                                                                                                         | search (incl. asset tag), pagination, filters, idempotent save                                                                    |

We checked that the e2e suite catches a missing Guard: deleting `@UseGuards` from `POST /items` makes tests fail. A unit test of `ItemsService` alone wouldn't notice.

## API overview

Full contract: [`docs/API.md`](docs/API.md). 🔒 = login required, 🛠️ = steward only.

| Method              | Route                                                                                           |             |
| ------------------- | ----------------------------------------------------------------------------------------------- | ----------- |
| POST                | `/auth/register`, `/auth/login` · GET `/auth/me` 🔒                                             |             |
| GET                 | `/items?search=&categoryId=&available=&page=&limit=` · `/items/:id`                             | public      |
| POST/PATCH/DELETE   | `/items`, `/items/:id`                                                                          | 🛠️          |
| GET/POST/DELETE     | `/wishlist`, `/wishlist/:itemId`                                                                | 🔒          |
| POST                | `/borrow-requests` · GET `/borrow-requests/mine`                                                | 🔒          |
| GET · PATCH         | `/borrow-requests?status=` · `/:id/approve` `/:id/reject` `/:id/return`                         | 🛠️          |
| GET · POST          | `/spaces`                                                                                       | public · 🛠️ |
| POST · GET          | `/bookings` · `/bookings/mine` · `/bookings/space/:id?from=&to=` · PATCH `/bookings/:id/cancel` | 🔒          |
| GET                 | `/bookings/all?date=`                                                                           | 🛠️          |
| POST · GET · DELETE | `/waitlist` · `/waitlist/mine` · `/waitlist/item/:itemId` · `/waitlist/:id`                     | 🔒          |
| GET                 | `/waitlist`                                                                                     | 🛠️          |
| GET                 | `/impact` (public) · `/impact/me` 🔒                                                            |             |

## Screenshots

> Captured locally from the seeded data. _Retake them from the live site before submitting if you change the UI._

| Catalog + community impact                  | Waitlist: joined                                    | Waitlist: item held for you                       |
| ------------------------------------------- | --------------------------------------------------- | ------------------------------------------------- |
| ![Catalog](docs/screenshots/01-catalog.png) | ![On waitlist](docs/screenshots/03-on-waitlist.png) | ![Hold ready](docs/screenshots/11-hold-ready.png) |

| Workspace booking                                     | My loans, late fee + personal impact              | Steward: return notifies waitlist                        |
| ----------------------------------------------------- | ------------------------------------------------- | -------------------------------------------------------- |
| ![Booking](docs/screenshots/05-workspace-booking.png) | ![Loans](docs/screenshots/04-my-loans-impact.png) | ![Return](docs/screenshots/08-admin-return-notifies.png) |

| Steward: waitlists                                        | Steward: manage the shelf                           | Mobile                                            |
| --------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------- |
| ![Admin waitlist](docs/screenshots/09-admin-waitlist.png) | ![Admin items](docs/screenshots/10-admin-items.png) | ![Mobile](docs/screenshots/12-mobile-catalog.png) |

## Author

Solo project by **<VINCENT OTIENO>**
