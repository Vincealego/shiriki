# Deployment

| Part | Host | URL |
|---|---|---|
| Database | Neon (free Postgres), or Render Postgres | *(private connection string, never commit it)* |
| `api/` (NestJS) | Render Web Service (free) | `https://YOUR-API.onrender.com` ← fill in |
| `client/` (React) | Vercel | `https://YOUR-APP.vercel.app` ← fill in |

Deploy in this order: **database → API → client → update CORS on the API.** Each step needs a URL from the one before.

---

## 1. Database

**Recommended: Neon** (neon.tech). Create a project, unit the **pooled** connection string (it contains `-pooler` and ends with `?sslmode=require`).

*Alternative: Render Postgres.* A free Render database **expires 30 days after creation**, and you only get one free database per account. Fine for the demo week, but note the date. If you use it, unit its **Internal Database URL** for the API.

## 2. Backend (`api/`) on Render

New → **Web Service** → connect the GitHub repo, then set:

| Setting | Value |
|---|---|
| Root Directory | `api` |
| Runtime | Node |
| Build Command | `npm install && npx prisma generate && npm run build` |
| Start Command | `npx prisma migrate deploy && node dist/main.js` |
| Health Check Path | `/health` |

**Environment variables:**

| Key | Value |
|---|---|
| `DATABASE_URL` | connection string from step 1 |
| `JWT_SECRET` | long random string (e.g. `openssl rand -hex 32`) |
| `CORS_ORIGIN` | leave as `http://localhost:5173` for now, fix in step 4 |
| `NODE_VERSION` | `22` |
| `FINE_PER_DAY` / `LOAN_DAYS` / `WAITLIST_HOLD_HOURS` | `50` / `7` / `48` (optional) |

*Or:* New → Blueprint, and Render reads [`render.yaml`](render.yaml).

Why these commands:
- `nest build` compiles TypeScript to `dist/main.js`, which is what Render actually runs.
- `npx prisma generate` **must** run during the build. The Prisma Client is generated code and isn't committed to git, so without it the app crashes on startup.
- `prisma migrate deploy` (not `migrate dev`) applies the committed migrations non-interactively and never resets data. `migrate dev` is for local use only.

**Verify:** open `https://YOUR-API.onrender.com/health` and you should see `{"status":"ok",...}`.

**Seed production once** (from your laptop; Render's free tier has no shell):

```bash
cd api
DATABASE_URL="<production connection string>" npx prisma db seed
```

## 3. Frontend (`client/`) on Vercel

New Project → import the repo, then set:

| Setting | Value |
|---|---|
| Root Directory | `client` |
| Framework preset | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Env var `VITE_API_URL` | `https://YOUR-API.onrender.com` (no trailing slash) |

`VITE_` variables are baked in **at build time**. If you change it, redeploy.

[`client/vercel.json`](client/vercel.json) rewrites every path to `index.html`, so refreshing `/items/3` works instead of returning a 404. Netlify users get the same from `client/public/_redirects`.

## 4. Lock down CORS

Back on Render, set `CORS_ORIGIN=https://YOUR-APP.vercel.app` (exact origin, no trailing slash; comma-separate if you need several) and let it redeploy.

## 5. Production smoke test (QA lead)

- [ ] `/health` returns ok
- [ ] Register a new member, log out, log in
- [ ] Search "drill", filter by category, toggle "Available now"
- [ ] Home page impact band shows numbers (not zeros) after seeding
- [ ] Save an item for later → refresh → still there
- [ ] Request to borrow → steward approves → member sees *On loan* + due date
- [ ] Amina joins the *Pressure Washer* waitlist → steward returns Brian's unit → Amina sees "held for you" → Brian (or anyone else) can't take it → Amina borrows it
- [ ] Book a workspace; a second account can't book an overlapping slot
- [ ] Member opening `/admin/items` is redirected away; the API returns 403 too
- [ ] *My loans* shows "Your impact" for a member with past loans
- [ ] Refresh a deep link (`/items/3`), which should not 404
- [ ] Browser console has no CORS errors

---

## Issues encountered and how we resolved them

*Items 1–3 came up during development. Items 4–7 are the course's known production pitfalls, handled up front. **Add your own deploy issues below**, since the rubric asks for the ones you actually resolved.*

| # | Symptom | Cause | Fix |
|---|---|---|---|
| 1 | `prisma migrate dev` failed: *Failed to fetch sha256 checksum … binaries.prisma.sh 403* | The dev environment's network blocked Prisma's engine-binary download | Moved to **Prisma 7 + `@prisma/adapter-pg`**, whose query engine is pure JS/WASM (no native binary at runtime). The initial migration SQL is committed in `prisma/migrations/`, so `migrate deploy` works anywhere |
| 2 | API crashed on start: `JwtStrategy requires a secret or key` | `main.ts` never loaded `.env`, so `JWT_SECRET` was undefined | Added `import 'dotenv/config'` and a fail-fast check that names any missing required env var |
| 3a | Seeding failed: `Module "@prisma/client" has no exported member PrismaClient` | Prisma 7 no longer generates the client during `npm install` | Ran `npx prisma generate`, and added a `postinstall: prisma generate` script so it always happens |
| 3 | After re-running the seed, `/items/10` returned 404 | `deleteMany` doesn't reset Postgres sequences, so IDs kept climbing | Seed now uses `TRUNCATE … RESTART IDENTITY CASCADE` |
| 4 | *(prevented)* Deployed app crashes immediately on startup | Prisma Client not generated in the build | `npx prisma generate` in the Build Command |
| 5 | *(prevented)* Browser "blocked by CORS policy" | Backend didn't allow the Vercel origin | `CORS_ORIGIN` env var read in `app.setup.ts` |
| 6 | *(prevented)* Refreshing `/items/3` on Vercel → 404 | Static host looks for a real file | SPA rewrite in `vercel.json` |
| 7 | *(prevented)* First request after idle takes ~1 min | Render free services sleep after 15 min idle | Client shows a "server may be waking up" message on network errors; open `/health` before the demo |
| 8 | *(prevented)* Waitlist holds never expire on a sleeping server | Cron jobs don't run while the service is asleep | Holds are expired lazily whenever a waitlist or borrow endpoint is called |
| | *Your deploy issues here* | | |
