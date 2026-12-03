# Solo Git workflow

Working alone doesn't remove the **"Code Quality & Git Collaboration"** marks (5%), and a clean PR history also gives you material for the demo and docs (50%). The grader still looks for a meaningful commit history and evidence of pull requests and review. So work the way a team would: branches, PRs, and a written self-review. Don't push everything to `main` in one commit.

> **Ask your instructor** how review is graded for solo students (self-review on PRs, or a classmate reviewing). If a classmate can review even 2–3 PRs, do that.

## Setup (once)
1. Create a **public** GitHub repo (this project: https://github.com/Vincealego/shiriki).
2. Push an initial commit containing only `README.md`, `.gitignore` and `docs/API.md`.
3. Settings → Branches → protect `main`: *Require a pull request before merging* and *Require status checks* (CI). As the only collaborator you can still merge your own PR; the history will show every change went through one.

## Build it up in small PRs (over several days, not one evening)

| # | Branch | Contents |
|---|---|---|
| 1 | `feature/prisma-schema` | `api/` skeleton, `prisma/*`, `prisma.config.ts`, `src/prisma/` |
| 2 | `feature/auth` | `src/auth/`, `src/common/`, `app.setup.ts`, `main.ts` |
| 3 | `feature/items-api` | `items/`, `categories/`, `wishlist/` |
| 4 | `feature/loans` | `borrow-requests/` incl. `fine.util.ts` + its unit tests |
| 5 | `feature/workspace-booking` | `spaces/`, `bookings/` + unit tests |
| 6 | `feature/waitlist` | `waitlist/` + unit tests |
| 7 | `feature/impact` | `impact/` + unit tests |
| 8 | `feature/client-shell` | `client/` setup, `index.css`, `lib/`, `context/`, shared components |
| 9 | `feature/member-pages` | catalog, item page, saved, loans, waitlist, workspaces |
| 10 | `feature/steward-pages` | `pages/admin/*` |
| 11 | `feature/e2e-and-ci` | `api/test/*`, `.github/workflows/ci.yml` |
| 12 | `chore/deploy` | `client/vercel.json`, `DEPLOYMENT.md` (Vercel + Neon) |
| 13 | `docs/readme` | `README.md`, screenshots, `CONTRIBUTIONS.md` |

For each PR:
```bash
git checkout main && git pull
git checkout -b feature/workspace-booking
# add the files for this step, run the tests
git add api/src/spaces api/src/bookings
git commit -m "feat(bookings): reject overlapping workspace bookings with 409"
git push -u origin feature/workspace-booking
```
Then open the PR, fill in the template, and **leave a real self-review comment** before merging (in the *Files changed* tab). For example: "Checked the overlap query uses strict `<`/`>` so back-to-back slots are allowed; added a test for it." Wait for CI to go green.

Use several commits per PR where it makes sense (`feat:`, `test:`, `fix:`, `docs:`) rather than one giant commit.

## Practise a real merge conflict (you'll be asked about it)
1. From `main`, create `feature/search` and change `findAll` in `items.service.ts` (e.g. add `description` to the search).
2. From the same `main`, create `feature/pagination` and change the same method (e.g. the default `limit`).
3. Merge the first PR. The second one now conflicts.
4. Resolve it locally: `git checkout feature/pagination && git merge main`, open the file, keep both changes, delete the `<<<<<<< ======= >>>>>>>` markers, run the tests, commit, push, merge.
5. Write it up in `CONTRIBUTIONS.md`.

## Demo-day evidence
Have the GitHub *Pull requests → Closed* list and one PR with your self-review comment ready to show.
