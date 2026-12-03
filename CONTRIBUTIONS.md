# Contribution Log

**Solo project** by **Vincent Otieno** ([Vincealego](https://github.com/Vincealego) on GitHub)

## Project summary

Shiriki is a community Library of Things aligned with **UN SDG 12: Responsible Consumption & Production**. Members borrow tools and equipment instead of buying them, and the app tracks the CO₂e and money saved. I chose the SDG and the idea, and took the project from setup to a live deployment: the database on **Neon**, and the NestJS API and React client as two **Vercel** projects.

**Live app:** https://client-lemon-sigma-89.vercel.app
**Live API:** https://api-rouge-zeta-32.vercel.app/health

## Challenges and how I solved them

| # | Challenge | What was wrong | How I solved it |
|---|---|---|---|
| 1 | Seeding the database failed: `Module "@prisma/client" has no exported member PrismaClient` | Prisma 7 no longer generates its client during `npm install` | Ran `npx prisma generate`, then added a `postinstall: prisma generate` script so it happens automatically, locally and on Vercel |
| 2 | `npm run start:dev` failed with `ENOENT … package.json` | I ran it from the project root; the backend lives in `api/` | Ran backend commands inside `api/` and frontend commands inside `client/` |
| 3 | Backend crashed with `EADDRINUSE: address already in use :::3000` | An older copy of the backend was still running in another terminal, so errors were showing up where I wasn't looking | Stopped the old process and kept exactly one terminal for `api` and one for `client` |
| 4 | Connecting to Neon | The copied connection string ended with `&channel_binding=require` | Used the pooled connection string ending in `?sslmode=require` |
| 5 | Wrong settings values in `.env` (late fee 10, loans 14 days) | Defaults didn't match the documented rules | Set `FINE_PER_DAY=50` and `LOAN_DAYS=7`, and corrected `.env.example` |
| 6 | Frontend URL showed `404 DEPLOYMENT_NOT_FOUND` | The Vercel client project had never deployed; a GitHub outage was delaying automatic deployments | Created the deployment manually from the `main` branch |
| 7 | Live site said "Cannot reach the server" | The API only allowed requests from `http://localhost:5173` (CORS) | Set `CORS_ORIGIN` to the Vercel client URL and **redeployed** the API, because changed environment variables only apply after a redeploy |
| 8 | Nearly overwrote the wrong secret | While editing `CORS_ORIGIN` I opened `DATABASE_URL` instead | Cancelled before saving; I now check the Key field before typing a value |
| 9 | Opening the bare API address showed `Cannot GET /` | The API had no route at `/` | Added a landing response that names the API and lists its endpoints |
| 10 | Keeping the database password safe | Secrets must never reach GitHub | Kept it only in the git-ignored `api/.env` and Vercel's encrypted environment variables, and checked `.env` isn't in the repo |

## Pull requests

| PR | Change |
|---|---|
| #1 | Removed the Render config, since I host everything on Vercel |
| #2 | Added the API landing response at `/` |
| #3 | Live URLs, Vercel deployment steps, Postman pointing at the live API, and this log |

The GitHub Actions test suite runs on every pull request.

## What I learned

- `prisma migrate deploy` is the safe production command; `migrate dev` is for local development and can reset data.
- CORS in practice: a browser blocks a site from calling an API on another address unless the API allows that exact address.
- `VITE_` variables are fixed when the frontend is built, so changing one needs a new deployment.
- Working in small branches and pull requests makes every change easy to review and undo.
