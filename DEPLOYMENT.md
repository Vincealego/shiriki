# Deployment

Shiriki is deployed as **two Vercel projects from the same GitHub repo**, plus a **Neon** PostgreSQL database.

| Part | Host | URL |
|---|---|---|
| Database | Neon (free PostgreSQL, AWS US East 2) | *(private connection string, never committed)* |
| `api/` (NestJS) | Vercel project `api`, Root Directory `api` | https://api-rouge-zeta-32.vercel.app ([/health](https://api-rouge-zeta-32.vercel.app/health)) |
| `client/` (React + Vite) | Vercel project `client`, Root Directory `client` | https://client-lemon-sigma-89.vercel.app |

Order: **database → API → client → CORS on the API**, because each step needs a URL from the one before.

---

## 1. Database (Neon)

1. Created a Neon project `SHIRIKI` (branch `production`, database `neondb`).
2. **Connect** → copied the **pooled** connection string (connection pooling on), and removed `&channel_binding=require`, keeping `?sslmode=require`.
3. From my laptop, applied the committed migrations and loaded the demo data:
   ```bash
   cd api
   npx prisma generate
   npx prisma migrate deploy   # applies prisma/migrations in order, never resets data
   npx prisma db seed          # 19 items, 9 categories, 4 workspaces, 7 users
   ```
   `migrate deploy` (not `migrate dev`) is the production-safe command: it only applies existing migrations, non-interactively.

Future schema changes: create the migration locally with `migrate dev` against a dev database, commit it, then run `npx prisma migrate deploy` against Neon.

## 2. Backend (`api/`) on Vercel

1. vercel.com/new → imported `Vincealego/shiriki` → **Root Directory `api`**. Vercel detected **NestJS** and builds it with zero configuration as a single Vercel Function, so no build or start command is set.
2. Environment variables (Production and Preview):

| Key | Value |
|---|---|
| `DATABASE_URL` | Neon pooled connection string (Secret) |
| `JWT_SECRET` | long random string, different from local (Secret) |
| `CORS_ORIGIN` | `https://client-lemon-sigma-89.vercel.app` |
| `FINE_PER_DAY` / `LOAN_DAYS` / `WAITLIST_HOLD_HOURS` | `50` / `7` / `48` |

3. The Prisma Client is generated during the build by the `postinstall: prisma generate` script in `api/package.json`. It is generated code and isn't committed to git, so without this the deployed app would crash on start.
4. Prisma 7 uses the `@prisma/adapter-pg` driver adapter (pure JavaScript), so no native query-engine binary has to run inside the serverless function.

**Verified:** `/health` returns `{"status":"ok",…}`, `/items` returns the 19 seeded items, and `/` lists the endpoints.

## 3. Frontend (`client/`) on Vercel

1. vercel.com/new → the same repo → **Root Directory `client`**, framework **Vite** (build `npm run build`, output `dist`).
2. Environment variable `VITE_API_URL` = `https://api-rouge-zeta-32.vercel.app` (no trailing slash). `VITE_` variables are baked in **at build time**, so changing it needs a redeploy.
3. `client/vercel.json` rewrites every path to `index.html`, so refreshing a deep link like `/items/3` works instead of returning 404.

## 4. CORS

Set the API's `CORS_ORIGIN` to the exact frontend origin and **redeployed the API** (environment variables are only read on a new deployment).

## 5. Production smoke test

- [x] API `/health` ok; `/` lists endpoints
- [x] Catalog loads with the community impact band
- [ ] Register a new member, log out, log in
- [ ] Search "drill", filter by category, toggle "Available now"
- [ ] Save an item for later → refresh → still there
- [ ] Waitlist: Amina joins the *Pressure Washer* queue → steward marks Brian's returned → Amina sees "held for you" → borrows it
- [ ] Book a workspace; an overlapping slot is rejected
- [ ] A member opening `/admin/items` is redirected away; the API returns 403
- [ ] Refresh a deep link (`/items/3`), which should not 404
- [ ] No CORS errors in the browser console

---

## Issues encountered and how I resolved them

| # | Symptom | Cause | Fix |
|---|---|---|---|
| 1 | `prisma migrate dev` failed in the build environment: *Failed to fetch … binaries.prisma.sh 403* | Network blocked Prisma's engine-binary download | Moved to **Prisma 7 + `@prisma/adapter-pg`** (no native binary at runtime); the initial migration SQL is committed |
| 2 | API crashed on start: `JwtStrategy requires a secret or key` | `main.ts` never loaded `.env` | Added `import 'dotenv/config'` and a fail-fast check naming any missing variable |
| 3 | Seeding failed: `Module "@prisma/client" has no exported member PrismaClient` | Prisma 7 no longer generates the client during `npm install` | Ran `npx prisma generate`; added a `postinstall: prisma generate` script so it always happens (PR #1) |
| 4 | Item pages returned 404 after re-seeding | Deleting rows doesn't reset Postgres ID sequences | Seed uses `TRUNCATE … RESTART IDENTITY CASCADE` |
| 5 | Local backend: `EADDRINUSE: address already in use :::3000` | A second copy of the API was already running | Stopped the old process; kept one terminal for `api` and one for `client` |
| 6 | Frontend URL showed `404 DEPLOYMENT_NOT_FOUND` | The client project had no deployment yet (GitHub outage delayed auto-deploys) | Created the deployment manually: Deployments → Create Deployment → `main` |
| 7 | Live site: "Cannot reach the server" | API still allowed only `http://localhost:5173` (CORS) | Set `CORS_ORIGIN` to the Vercel client URL and **redeployed** the API |
| 8 | Opening the bare API URL showed `Cannot GET /` (looked broken) | No route at `/` | Added a landing response listing the endpoints (PR #2) |
| 9 | *(prevented)* Waitlist holds never expiring on a serverless backend | No always-on process to run scheduled jobs | Holds expire lazily whenever the waitlist or loan endpoints are called |
