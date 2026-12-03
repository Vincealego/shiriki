# API contract

Base URL: `http://localhost:3000` locally, https://api-rouge-zeta-32.vercel.app in production.
Auth: `Authorization: Bearer <accessToken>` from `/auth/login` or `/auth/register`.
Errors always look like `{ "statusCode": 409, "message": "…", "error": "Conflict" }` (`message` is an array for validation errors).

**Every team member codes against this file.** Change it in the same PR as the code.

## Auth
| | Route | Body | Returns |
|---|---|---|---|
| POST | `/auth/register` | `{ name, email, password (≥8) }` | `{ accessToken, user }`, always role `MEMBER` |
| POST | `/auth/login` | `{ email, password }` | `{ accessToken, user }` · 401 on bad credentials |
| GET 🔒 | `/auth/me` | | `user` (never includes password) |

## Items & categories
| | Route | Notes |
|---|---|---|
| GET | `/items?search=&categoryId=&available=true&page=1&limit=12` (search covers name, brand, description, asset tag) | `{ data: Item[], meta: { total, page, limit, totalPages } }` · `limit` ≤ 50 |
| GET | `/items/:id` | Item + `category` + `waitlistCount` |
| POST 🛠️ | `/items` | `{ name, assetTag (SHR-XXX-000), brand?, totalUnits?, categoryId?, condition? (NEW/GOOD/FAIR), replacementValue? (KES), co2PerLoanKg?, description?, imageUrl? }` |
| PATCH 🛠️ | `/items/:id` | partial; `totalUnits` can't go below units on loan |
| DELETE 🛠️ | `/items/:id` | |
| GET / POST 🛠️ | `/categories` | `{ name, icon? }` |

## Wishlist 🔒
| | Route | |
|---|---|---|
| GET | `/wishlist` | items with nested `item` |
| POST | `/wishlist` | `{ itemId }`, idempotent |
| DELETE | `/wishlist/:itemId` | |

## Borrow requests
Status: `REQUESTED → APPROVED → RETURNED` (or `REQUESTED → REJECTED`).

| | Route | Notes |
|---|---|---|
| POST 🔒 | `/borrow-requests` | `{ itemId }` · 409 if duplicate, ≥5 active, no units, or the unit is held for a waitlisted member |
| GET 🔒 | `/borrow-requests/mine` | each row adds `isOverdue`, `currentFine` |
| GET 🛠️ | `/borrow-requests?status=REQUESTED` | |
| PATCH 🛠️ | `/borrow-requests/:id/approve` | sets `dueDate` = now + `LOAN_DAYS`, decrements `availableUnits` |
| PATCH 🛠️ | `/borrow-requests/:id/reject` | passes the unit to the waitlist |
| PATCH 🛠️ | `/borrow-requests/:id/return` | stores `fineAmount` (backend-calculated), returns `daysLate`, `waitlistNotifiedUserIds` |

**Late-fee rule:** (default KES 50/day, 7-day loans) whole calendar days (UTC) between due date and return × `FINE_PER_DAY`. Never negative; time of day ignored.

## Spaces & bookings
| | Route | Notes |
|---|---|---|
| GET | `/spaces` | public |
| POST 🛠️ | `/spaces` | `{ name, description?, capacity? }` |
| POST 🔒 | `/bookings` | `{ spaceId, date: "YYYY-MM-DD", startTime: "HH:mm", endTime: "HH:mm" }` |
| GET 🔒 | `/bookings/mine` | |
| GET 🔒 | `/bookings/space/:spaceId?from=YYYY-MM-DD&to=YYYY-MM-DD` | confirmed bookings (for the availability grid) |
| PATCH 🔒 | `/bookings/:id/cancel` | owner or steward |
| GET 🛠️ | `/bookings/all?date=` | |

**Booking rules:** 08:00–20:00, end > start, ≤ 4 hours, not in the past.
**Conflict:** an existing CONFIRMED booking on the same space and date where `existing.start < new.end AND existing.end > new.start` → **409**. Back-to-back is allowed.

## Waitlist ⭐
Status: `WAITING → NOTIFIED → FULFILLED`, or `EXPIRED` / `CANCELLED`.

| | Route | Notes |
|---|---|---|
| POST 🔒 | `/waitlist` | `{ itemId }` · 409 if a unit is free, already queued, or already borrowing it · returns `position` |
| GET 🔒 | `/waitlist/mine` | with `position` for WAITING entries |
| GET 🔒 | `/waitlist/item/:itemId` | `{ queueLength, entry }` for the item page |
| DELETE 🔒 | `/waitlist/:id` | leave; if you held a unit it goes to the next person |
| GET 🛠️ | `/waitlist` | all active entries with item + user |

## Impact (SDG 12) 🌍
| | Route | Returns |
|---|---|---|
| GET | `/impact` | `{ loans, co2SavedKg, moneySavedKes, members, itemsShared, mostBorrowed: [{ itemId, name, loans }] }` |
| GET 🔒 | `/impact/me` | `{ loans, co2SavedKg, moneySavedKes }` for the logged-in member |

Only loans that actually went out (`APPROVED` or `RETURNED`) count. Each one adds the item's `co2PerLoanKg` and `replacementValue`.

## Health
`GET /health` → `{ status: "ok", time }`
