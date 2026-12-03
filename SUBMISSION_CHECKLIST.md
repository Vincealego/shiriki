# Submission checklist

Tick everything before you press **Finish Assignment**.

## How the marks are weighted (updated brief)
| Area | Weight | Where it's covered |
|---|---|---|
| **Presentation & Documentation** | **50%** | Demo deck + `docs/DEMO_SCRIPT.md`, `README.md`, `CONTRIBUTIONS.md`, the Google Doc |
| Core Functionality | 25% | Every flow works on the **live** site (smoke test in `DEPLOYMENT.md` §5) |
| UI/UX Design | 10% | Same look on every page; check on your phone |
| Code Quality & Git | 5% | Small PRs with self-review (`docs/SOLO_WORKFLOW.md`) |
| Testing & Deployment | 5% | 116 tests + CI; live and stable |
| Advanced Feature | 5% | Waitlist (+ SDG impact tracker) |

Half the grade is the demo and the documents, so **rehearse the demo at least twice and time it (5–7 min).**

## Solo submission
Confirm with your instructor how "multi-contributor history" and "code review" are judged for a solo student.

## Files the grader checks
- [ ] `README.md`: features ✅, tech stack ✅, setup ✅, screenshots ✅, SDG explanation ✅, **live URLs filled in** ⬜
- [ ] `DEPLOYMENT.md`: steps ✅, issues resolved ✅, **your URLs + your own deploy issues** ⬜
- [ ] `api/test/*.e2e-spec.ts` ✅ (4 files, 50 tests) and `api/src/**/*.spec.ts` ✅ (6 files, 55 tests)
- [ ] `CONTRIBUTIONS.md`: **your solo log, in your own words, with PR links** ⬜

## Deliverables
- [ ] GitHub repo created (public, or with your instructor added if private)
- [ ] Meaningful history: work merged through ~13 small PRs over several days, each with a self-review comment (see `docs/SOLO_WORKFLOW.md`)
- [ ] One merge conflict practised, resolved and written up
- [ ] Branch protection on `main`; CI green on the final commit
- [ ] Frontend + backend both live and publicly reachable
- [ ] **Deployed version matches the repo**: redeploy after the final merge
- [ ] Production smoke test done (list in `DEPLOYMENT.md` §5)
- [ ] Screenshots retaken from the live site if the UI changed
- [ ] 5–7 min demo rehearsed (`docs/DEMO_SCRIPT.md`), with a recording as backup
- [ ] Peer evaluation: ask your instructor whether a solo self-assessment is needed instead

## The Google Doc you submit
The deliverables go in **one Google Doc you share as a link**. A ready-to-fill version is provided: paste in your URLs, set sharing to *Anyone with the link → Viewer*, and test the link in a private window.

## Summary block (also at the top of the Google Doc)
```
Project:  Shiriki, a community Library of Things (UN SDG 12: Responsible Consumption & Production)
Repo:     https://github.com/<org>/<repo>
Frontend: https://<app>.vercel.app
API:      https://<api>.onrender.com/health
Demo logins (password Password123!): steward@shiriki.test / amina@shiriki.test
Advanced feature: Waitlist for high-demand items (+ SDG impact tracker)
Submission: solo
```
