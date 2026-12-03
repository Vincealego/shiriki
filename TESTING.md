# Testing

[![CI](https://github.com/Vincealego/shiriki/actions/workflows/ci.yml/badge.svg)](https://github.com/Vincealego/shiriki/actions/workflows/ci.yml)

**135 automated tests**: 58 backend unit tests, 66 backend end-to-end tests and 11 frontend tests. GitHub Actions runs all of them against a real PostgreSQL database on every pull request and every push to `main`.

## The riskiest logic, and the tests that protect it

| Business rule | Unit tests (service in isolation, mocked `PrismaService`) | End-to-end tests (real HTTP + real test database) |
|---|---|---|
| **Borrowing** (BorrowRequest lifecycle, stock, late fees) | [`borrow-requests.service.spec.ts`](api/src/borrow-requests/borrow-requests.service.spec.ts): **16 tests**<br>[`fine.util.spec.ts`](api/src/borrow-requests/fine.util.spec.ts): **8 tests** | [`borrowing.e2e-spec.ts`](api/test/borrowing.e2e-spec.ts): **13 tests** |
| **Waitlist + notifications** (WaitlistEntry, 48-hour holds, expiry) | [`waitlist.service.spec.ts`](api/src/waitlist/waitlist.service.spec.ts): **11 tests** | [`waitlist.e2e-spec.ts`](api/test/waitlist.e2e-spec.ts): **11 tests** |
| **Workspace booking conflicts** (Booking) | [`bookings.service.spec.ts`](api/src/bookings/bookings.service.spec.ts): **14 tests** | [`booking-conflicts.e2e-spec.ts`](api/test/booking-conflicts.e2e-spec.ts): **17 tests** |
| **Role checks** (member vs steward) | [`roles.guard.spec.ts`](api/src/auth/roles.guard.spec.ts): **4 tests** | [`auth-roles.e2e-spec.ts`](api/test/auth-roles.e2e-spec.ts): **19 tests** |
| SDG 12 impact metrics | [`impact.util.spec.ts`](api/src/impact/impact.util.spec.ts): **5 tests** | covered in the borrowing and catalog flows |
| Catalog search + saved items | | [`catalog.e2e-spec.ts`](api/test/catalog.e2e-spec.ts): **6 tests** |
| Frontend | [`SearchBar`](client/src/components/SearchBar.test.jsx), [`ProtectedRoute`](client/src/components/ProtectedRoute.test.jsx), [`ImpactStats`](client/src/components/ImpactStats.test.jsx), [`format`](client/src/lib/format.test.js): **11 tests** | |

## What each area checks

**Borrowing**
- A member can request an available item; duplicate active requests are rejected (409); login and a valid body are required (401, 400).
- Only a steward can approve (member: 403). Approval sets a **7-day due date** and takes the unit off the shelf; approving twice is rejected (400).
- With no units left, other members are refused (409) and pointed to the waitlist.
- An overdue loan shows its member a **live late fee**; the return stores the **backend-calculated** fee (2 days late = KES 100) and puts the unit back.
- Rejecting a request keeps the unit on the shelf and passes it to the waitlist; a member can hold at most **5** active requests.
- Fee maths (unit): on time = 0; 00:01 the next day = 1 day late; early returns never go negative; month and year boundaries; rounding.

**Waitlist and notifications**
- Members can only queue for an item with no free unit; they see their **position**; duplicates and the current borrower are refused (409).
- **A return notifies the first member in line**: the API returns who was notified, their entry becomes `NOTIFIED` with a **48-hour hold**, and it appears in their waitlist (the navbar badge).
- **Nobody can jump the queue**: another member asking for the held unit gets 409; the holder borrows it and the entry becomes `FULFILLED`.
- **An expired hold passes to the next member automatically**; leaving while holding passes the hold on; members can't touch other members' entries (403).
- Unit tests cover FIFO order, one hold per free unit, expiry, and stopping when the queue is empty.

**Workspace booking conflict detection**
- Rule: two bookings overlap when `existing.start < new.end` **and** `existing.end > new.start`.
- Five overlap shapes are rejected with **409**: starts inside, ends inside, fully inside, fully surrounds, identical.
- **Back-to-back** bookings (before and after), the same time in **another workspace**, and the same time on **another day** are all allowed.
- A cancelled booking frees its slot; only the owner or a steward can cancel (403).
- Validation: bad times, end before start, past dates and bookings over 4 hours are rejected (400); opening hours 08:00–20:00.

## Proof that the tests catch regressions

Each was checked by deliberately breaking the code, running the suite, then restoring it:

| Deliberate bug | Result |
|---|---|
| Removed the role guard from `POST /items` | role-check e2e tests **fail** |
| Changed the overlap query to compare the wrong times | **4** booking-conflict e2e tests **fail** |
| Stopped a return from notifying the waitlist | waitlist notification e2e test **fails** |

A unit test of a service alone can never notice a missing guard, because the guard sits on the controller. That's why the role checks are also tested end to end.

## Running the tests

```bash
cd api
npm test                 # 58 unit tests, no database needed
npm run test:cov         # unit tests with a coverage report
cp .env.test.example .env.test   # point DATABASE_URL at a separate test database
npm run test:e2e         # 66 e2e tests: applies migrations, then real HTTP against the test DB

cd ../client
npm test                 # 11 frontend tests
```

The e2e suite refuses to run unless `DATABASE_URL` in `.env.test` points at a database whose name contains `test`, so it can never wipe the development or production data.
