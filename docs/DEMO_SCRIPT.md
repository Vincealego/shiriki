# Demo script (5–7 minutes)

**Solo tip:** you drive both windows, so practise switching between them smoothly. A recorded backup is especially worth having when there's no teammate to cover a hiccup.

**Before you start:** open https://api-rouge-zeta-32.vercel.app/health once to warm up the API. Use two browser windows: **A = Amina (member)** in a normal window, **B = Steward** in a private window. Re-seed the night before so the demo data is fresh.

| Time | Section | Show |
|---|---|---|
| 0:00 | Intro | **The problem:** households buy tools they barely use, which means waste, cost and emissions. **SDG 12** (targets 12.5 and 12.8). **The idea:** a neighbourhood Library of Things. Solo project: I covered PM, backend, frontend and QA/deploy. Architecture: React → NestJS → Prisma → Postgres, with both apps on Vercel and the database on Neon. |
| 0:50 | Catalog | Home page: the **community impact band** (loans, kg CO₂e, KES saved). Type "dri" (debounced search) → *Cordless Drill*; filter *Camping & Outdoors*. |
| 1:40 | Catalog | **A:** open the *4-Person Tent* → "saves ~25 kg CO₂e and KES 15,000" → **Save for later** → *Saved* page. |
| 2:10 | Loans | **A:** *My loans*: **Your impact** panel; the *Step Ladder* is **overdue** with a live late fee. "The fee is computed on the server; the client never sends an amount." |
| 2:50 | ⭐ Feature | ⭐ **Waitlist.** **A:** open *Pressure Washer* (only one, Brian has it) → **Join waitlist** → "#1". **B:** Loans → On loan → **Mark returned** on Brian's → message says the next member was notified. **A:** refresh: orange **Waitlist badge**, "held for you until…" → **Borrow my held item**. Explain the 48h hold and lazy expiry (no cron on a sleeping free server). |
| 4:15 | Quality | **A:** *Workspaces* → Repair Café Bench, book 10:00–12:00. Try 11:00 → blocked; the API returns 409 too. Back-to-back 12:00 works. |
| 4:50 | Quality | **A:** visit `/admin/items` → bounced back. Show the CI run on GitHub (green), and say *"our e2e tests fail if anyone deletes a Guard: we checked."* |
| 5:30 | Intro | **B:** *Manage the shelf* (add an item with replacement value + CO₂e), Bookings, Waitlists. Show the closed-PR list, one self-review comment, and the merge conflict you resolved. |
| 6:15 | Close | Next steps: SMS reminders via Africa's Talking, M-Pesa for late fees, measured CO₂e figures. Questions. |

**Likely Q&A questions**
- *How did you calculate CO₂e?* Per-item estimates entered by stewards; the seed values are placeholders; one loan is treated as one avoided purchase (an upper bound). Say this honestly.
- Why `migrate deploy` not `migrate dev` in production? Why can't a unit test catch a missing Guard?
- Two people book the same slot at the same moment? The overlap check is read-then-write. Under heavy concurrency, add a DB exclusion constraint or a serializable transaction.
- Why lazy hold expiry instead of a cron job?
