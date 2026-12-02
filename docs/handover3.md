# FinCheck engineering handover 3

**Snapshot: 2 December 2026.** Start here. This file records the Learn sprint and the assistant sprint, then the next work. Earlier baselines remain in [handover 2](handover2.md) and the [original handover](HANDOVER.md). The repository is [Farscent/silicon-valley-buildathon](https://github.com/Farscent/silicon-valley-buildathon), branch `dev`. Read [AGENTS.md](../AGENTS.md) before making changes.

Commits on `origin/dev`:

| Sprint    | Commit    | Message                                             |
| --------- | --------- | --------------------------------------------------- |
| Learn     | `1ecf1d4` | `feat: learn sprint done`                           |
| Assistant | `c1f2625` | `feat: point the assistant at the Learn suggestion` |

`package-lock.json` had a local modification that was not part of either sprint. Do not commit it unless that dependency change is intentional.

## Product direction

FinCheck helps people in Indonesia turn income into an essentials-first plan they can adjust. It records money people enter themselves. A balance is a planning figure, not a bank balance. Allocations do not move real money.

These two sprints connect a lesson, a decision, and a next step. They do not add another dashboard, another model, or a way for the assistant to move money.

## Sprint 1: Learn

### Before

`/learn` and `/learn/cashflow` were the same screen. With no lesson in the URL, the app opened "Understanding your cash flow" and listed the other lessons in a sidebar. There was no library, no suggested next step, and no saved course step.

Each lesson was a long article, an example, sometimes a generic calculator, and a three-question quiz. Progress meant a perfect score. A later worse attempt kept the completion but showed the new score beside "complete" without saying which was which. Leaving the page dropped unsaved answers.

Recommendations were a tag on the open lesson. They looked at the current month, so on 1 December the Test account got no cash-flow suggestion even though September 2026 was Rp180,000 over. Completed lessons were not filtered out.

### After

`/learn` is a library. It shows one suggested next step and why, path cards with progress, and the existing lesson list. `/learn/cashflow` and the other lesson URLs still open that lesson directly.

The pilot course is **Buat Rp3 juta cukup untuk sebulan** / **Make Rp3 million last the month**, at `/learn/course/last-the-month`. The five steps are addressable:

| Step        | What the learner does                                                                                                                                                 |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Explain     | Sees that only money already received can be planned. The example is labeled, not their records.                                                                      |
| Demonstrate | Inspects September 2026 from the Test scenario. Repeat costs are separate from the campus ticket and the mall outing.                                                 |
| Practice    | Tries one change in a sandbox and sees the effect on this month and on next month if the pattern returns.                                                             |
| Feedback    | Reads the trade-off. A leftover is not new income and was not saved. Cutting food can close the gap on paper, but food is a need.                                     |
| Apply       | Optionally opens that month in the ledger or analytics, only if the month is in their records. Previewing an allocation goes to `/plan` and still needs confirmation. |

September 2026 in the labeled example: income Rp3,000,000, expenses Rp3,180,000, shortfall Rp180,000. Those figures are checked against `scripts/student-history.ts`. They are not the learner's ledger unless they opt in.

Practice never posts a transaction or moves savings. Empty accounts use the same example. A person with a completed month can opt into their own figures. December 2026 on the Test account is empty and does not count as a completed month.

Course progress is in `learning_progress`, not in the financial revision. A step can be started, in progress, or completed. Refresh, Back/Forward, and a language change keep the step. A failed quiz keeps completion, latest score, and best score separate. Submitted answers are restored. An unsaved selection is still local.

Suggestions have a reason code. A new account is pointed at the course. A recent completed month that spent more than it received points at the same course, including the Test account on an empty December. Completed lessons are left out of the first pass unless the card is marked as a review.

`--refresh-demo` does not delete `learning_results` or `learning_progress`. API contract remains v3. The ten lesson IDs are unchanged.

### Where to look

| Area                       | Files                                                        |
| -------------------------- | ------------------------------------------------------------ |
| Library and course UI      | `src/components/Learn.tsx`, `src/components/EducationV2.tsx` |
| Routes                     | `src/routes.tsx`                                             |
| Course content and sandbox | `shared/course.ts`, `shared/locales/{id,en}/course.json`     |
| Progress and suggestions   | `server/education.ts`                                        |
| Tests                      | `tests/course.test.ts`, `tests/learn-progress.test.ts`       |

## Sprint 2: Assistant

### Before

The assistant could explain a confirmed plan, draft an entry for review, and call read-only tools when Qwen was configured. Product help only covered add, edit, plan, goals, and the assistant itself. It did not know `/learn`, the new course, bills, or analytics. "What should I do next?" fell through to a generic local paragraph, or to Qwen if a provider was configured. Qwen was never allowed to set amounts.

### After

The assistant uses the same Learn suggestion as the library. It still cannot move money.

| Question                                                         | What happens                                                                                                                                                         |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What should I do next? / Apa yang harus saya lakukan berikutnya? | Local answer from the Learn suggestion. A new account gets the course and a link to record a first income. Nothing is saved until they confirm that form.            |
| Why is this month tight?                                         | Same suggestion. If a recent month was short, the amount comes from the ledger, not from a model.                                                                    |
| How do I open Learn, bills, or analytics?                        | Local help that names the real page. Unknown workflows, including bank connections, get no invented answer.                                                          |
| Other questions, such as why the emergency fund comes first      | Qwen only if a provider is configured and reachable. Otherwise a labeled local explanation of the confirmed plan, or a prompt to record essentials and income first. |

On a checkout with no `.env`, `QWEN_PROVIDER` defaults to `fallback`. The assistant does not call Ollama or Alibaba. Consent is still required, but consent does not create a provider. The badge should say local explanation mode, not that Qwen is available.

If Qwen is configured and fails, the app falls back to the labeled local explanation. Numerical prose from the model is still withheld when the engine has a verified figure. Drafts still open the existing review screen. Hosted DashScope has not been live-checked. Do not claim it works.

The education tool can point at the course by id, title, reason, and href. It must not invent a course body.

### Where to look

| Area                     | Files                                     |
| ------------------------ | ----------------------------------------- |
| Question routing         | `server/app.ts`, `server/product-help.ts` |
| Shared suggestion        | `server/education.ts` (`learningContext`) |
| Read-only course pointer | `server/ai-tools.ts`                      |
| Assistant and Help UI    | `src/App.tsx`, `src/components/Guide.tsx` |
| Tests                    | `tests/assistant-guide.test.ts`           |

## What is still shallow

- Only one course is a journey. The other ten lessons are still articles plus a quiz. Five still use generic calculators.
- Unsaved quiz answers are still local. There is no practice schedule.
- The assistant can name the next step. The rest of the first session, from sign-up through a first income and a first expense, is not yet guided on every screen.
- Recurring bill edits still use end-and-recreate. Forecasts still need visible assumptions. There is no bank sync and no real payment.
- The mark and the glass treatment are unchanged.
- Hosted Qwen and real email delivery are still unverified.

## What to build next

Do these in order. Do not start by upgrading the model.

1. **Finish the empty-account path outside the assistant.** Walk land, sign up, skip or finish setup, record a first income, record a first expense, and read the result. One next action at a time for an empty account, a shortfall, an upcoming bill, or a new month. Check that recorded balance, allocated funds, and safe-to-spend stay distinct. Do not promise that budgeting can close a gap when income is not enough.
2. **Test the pilot with people before adding courses.** Use Indonesian-speaking students and people with irregular income. Measure whether they can explain why September went over and find the next action. Do not treat that as a product-impact claim until a baseline exists. Only then extend depth for a first budget, uneven income and a buffer, saving for a goal, and borrowing and fraud.
3. **Live Qwen only as an opt-in check.** Use a real workspace key, a bounded synthetic run, and no paid call inside `npm test`. Report failures and usage honestly. Until that run exists, hosted Qwen stays unverified. Local fallback must remain labeled.
4. **Leave these until the path above is done.** Brand and favicon work, splitting `App.tsx`, recurring-bill revision, forecasts, import/export, and any bank integration. Pending OJK PDFs stay pending until someone opens the direct source.

## How to verify

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run dev
```

Follow the launcher's printed URL. The usual local ports are `http://127.0.0.1:5173` for the app and `http://127.0.0.1:3001` for the API. `GET /api/health` through the app should report contract v3.

The latest recorded automated check after the assistant sprint was **64 passing tests**, plus a passing typecheck and production build. That suite does not call a live model. No browser pass of the new Learn and assistant screens was recorded in this handover.

Manual check:

1. Sign in, or register an empty account.
2. Open `/learn`. A new account should be pointed at the Rp3 million course.
3. Open `/learn/course/last-the-month`. Try one sandbox change. Balances must not change.
4. Open `/assistant`, tick consent, and ask "What should I do next?" The answer should be labeled as coming from records, link to the course, and not change balances.
5. Ask "How do I open Learn?" The answer should name `/learn`.
6. Switch language and use Back. The course step should remain.

The Test account is **Test** at `test@gmail.com`. The password is `FINCHECK_DEMO_PASSWORD` from the environment used to seed it. It is not stored in the repo. Create it with:

```bash
FINCHECK_DEMO_PASSWORD='your-password' npm run demo:student
```

Use `--refresh-demo` only to replace that labeled account's financial history. The command backs up the database first. New accounts otherwise start empty.

Never commit runtime databases, backups, `.env` files, session tokens, reset links, or personal financial exports.
