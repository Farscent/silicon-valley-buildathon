# FinCheck engineering handover 2

**Snapshot: 1 December 2026.** This file is the baseline before the Learn and assistant sprints. Start with [handover 3](handover3.md) for those two sprints and the next work. The repository is [Farscent/silicon-valley-buildathon](https://github.com/Farscent/silicon-valley-buildathon). Read [AGENTS.md](../AGENTS.md) before making changes.

## Product direction

FinCheck helps people in Indonesia turn income into an essentials-first plan they can adjust as their circumstances change. Its five pillars are adaptive planning, resilience, goal-based saving, contextual education, and optional Qwen assistance. It tracks money people record themselves. A balance is a planning figure, not a bank balance, and allocations do not move real money.

**Start the next sprint with Learn.** The opportunity is to connect a lesson, a decision, and a useful next step in the actual product. Ship one complete learning journey before adding more modules or polishing another dashboard.

## What shipped

| Area                    | Current behavior                                                                                                                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Customer journey        | Addressable public and private pages, sign-in return paths, Back/Forward support, skippable and replayable setup, a feature tour, and dedicated pages for longer tasks. Short confirmations stay in dialogs.                                                             |
| Transactions            | One entry flow for income and expenses; chronological monthly ledger; direct Edit and Delete; date changes appear in the correct month. Users can record a real expense with a disclosed shortfall.                                                                      |
| Plan, bills and goals   | Review, customize, or defer allocation of an income receipt; adjust exact IDR amounts later. Protect bill reservations. Create, edit, fund, release, complete, archive, or delete a goal. Deletion releases savings without creating income.                             |
| Dashboard and Analytics | Recorded balance, safe-to-spend, upcoming bills, goals, recent activity, and actual ledger reports. Dashboard and Analytics offer Bars and mirrored Flow charts. A month opens the corresponding ledger; chart style is remembered on the device.                        |
| Visual system           | One light forest/sage glass workspace, including Analytics, with warm spending accents. Grouped page finder with `Ctrl+K`, globe language menu, and the geometric F/check mark across the app and PWA assets. [DESIGN.md](../DESIGN.md) records the reference decisions. |
| Learn and Help          | Ten bilingual lessons in four paths, 30 quiz questions, five illustrative calculators, sourced references, completion tracking, basic account-aware recommendations, and separate product help.                                                                          |
| Assistant               | Deterministic product guidance and optional Ollama/DashScope Qwen flows. The provider can explain plans, draft entries, and request read-only calculations. A person reviews and confirms any financial change.                                                          |

The local **Test** scenario has 4,593 synthetic records from December 2021 through November 2026, 73–78 entries per month, and Rp3,000,000 monthly income. June through August and November come in under budget; September runs Rp180,000 over; October comes in Rp40,000 under. December 2026 is intentionally empty. The seed includes examples such as daily meals, Rp12,000–15,000 Gojek rides, and weekly laundry. Use it to inspect a populated journey, not as evidence of user behavior.

## What is still shallow

- **Only one course is a journey.** `/learn` is a library with one suggested next step, path cards, and Continue. The pilot course is “Make Rp3 million last the month” at `/learn/course/last-the-month`. The other ten lessons are still articles plus a quiz. Five still use generic calculators.
- **Lesson quizzes remember a submitted result, not an unsaved attempt.** Completion, latest score, and best score stay distinct, and a failed retake does not erase completion. Answers are restored after a submitted check. An unsaved selection is still local. There is no practice schedule.
- **The return visit needs a clearer purpose.** Users can see their balances and act, but the next useful action after sign-up, a shortfall, a new income event, or a new month needs more guidance. The feature tour introduces controls; it does not establish a useful personal routine.
- **Some advanced flows need another pass.** Long-history search and monthly comparison need to be distinguished from page search. Recurring bill edits still use end-and-recreate. Forecasts for unpaid bills, variable income, and goals need visible assumptions and better empty states. There is no bank sync or real payment execution.
- **The brand is coherent but still generic.** The F/check mark is usable at small sizes and consistent across assets, but it is an early mark. The glass treatment and sage palette should support a distinctive FinCheck experience beyond the balance and assistant cards.

The Learn sprint shipped the pilot course, a library at `/learn`, course progress in `learning_progress`, and suggestions with reason codes. Practice is a labeled sandbox. It does not post a transaction or move savings, and saving a step does not bump the financial revision. `--refresh-demo` does not delete `learning_results` or `learning_progress`. API contract remains v3.

The assistant sprint keeps that boundary. A "what next" question uses the same Learn suggestion and links to a real page. How-to questions for Learn, bills, and analytics are answered locally. Qwen still cannot set amounts or save a record. Hosted Qwen remains unverified.

## Priority one: Learn

### The short course is in the product

**“Make Rp3 million last the month”** is the shipped pilot. It reuses the labeled September 2026 Test scenario, separates repeat costs from the occasional outing, and runs the change in a sandbox. The apply step can open that month in the ledger or analytics only when the month is in the signed-in records, or preview an allocation on `/plan`. Empty accounts use the same example. The sandbox never posts a transaction or moves savings.

| Slice                              | Deliverable                                                                                                                                                                                                                                                       | Acceptance check                                                                                                                                                                           |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Discover and resume                | Make `/learn` a library with one suggested next step, visible progress, path cards, and Continue. Keep `/learn/:lessonId` as a direct link into a lesson.                                                                                                         | A first-time user can pick a starting point unaided; an existing learner can resume after refresh, Back/Forward, or a language change.                                                     |
| Teach through a decision           | Break the pilot into short steps: explain, demonstrate, practice, show feedback, then apply. Give calculators everyday field labels and show their assumptions and units.                                                                                         | A learner can explain why September went over budget and identify one reasonable adjustment. The example supports both languages and keyboard/mobile use.                                  |
| Persist meaningful progress        | Add a small progress model for started, in progress, and completed. Keep completed status, latest result, and any best result distinct. Use stable lesson and question identifiers across translations.                                                           | Existing completions survive the change. A failed retake does not appear as a failed course or erase completion. Resuming progress has no effect on balances or financial revisions.       |
| Connect recommendations to context | Surface a short explanation for each suggestion. Start with understandable signals: recent completed-month cash flow, an unfunded bill, or insufficient emergency reserves. Exclude completed lessons from first-pass recommendations unless labeled as a review. | A new account sees a useful starting point. The demo gets a relevant suggestion even on December 1 with no activity. The learner can opt into using their own figures or keep the example. |

### Content and validation

- Organize the next paths around decisions people actually make: **first budget**, **uneven income and a buffer**, **saving for a goal**, and **borrowing and fraud**. Extend depth with scenarios and feedback before expanding the number of lessons.
- Replace a one-size-fits-all quiz ending with feedback for each choice and a concrete follow-up. Include plausible wrong answers and teach the trade-off between timing, available cash, and obligations. Recheck any answer-order changes against both language catalogs and existing progress.
- Keep references attached to the claims they support. The [source register](FINANCIAL_EDUCATION_SOURCES.md) distinguishes verified sources from pending ones; the pending OJK PDFs need direct review or a verified replacement. AI can help explain curated material but should not serve as the source of record.
- Test the pilot with Indonesian-speaking students and people with irregular income. Start with task completion, ability to explain the decision, and whether participants can find the next action. Measure learning and product usage separately; define baselines before claiming an improvement.

## Roadmap after Learn

1. **First-session and return journeys.** Test land → sign up → plan a first income → record a first expense → understand the change. Add one meaningful next action at a time for an empty account, a shortfall, an upcoming bill, or a new month. Validate the difference between recorded balance, allocated funds, and safe-to-spend.
2. **Planning and history depth.** Add useful month comparisons and clear category breakdowns, consider quick transaction lookup behind a simple control, improve recurring bill revision and upcoming cash-flow scenarios, and explain gaps between goal targets and actual pace. Validate any forecast against the ledger and label uncertain assumptions. Evaluate import/export improvements against real use cases before introducing bank integrations.
3. **Brand and interaction craft.** Explore a more ownable mark based on planning or allocating money, test recognizability at favicon and mobile sizes, and verify that it reads in one color. Keep one palette and refine density, typography, contrast, and states across forms, charts, and Learn. Use the [reference map](../DESIGN.md) and review populated and empty screens with screenshots.
4. **Engineering and release readiness.** Split the oversized `App.tsx` along routed domains, remove unused legacy view implementations after checking routes, and consolidate shared UI primitives where that reduces duplication. Profile real queries against the 4,593-entry fixture. Validate hosted Qwen and email on a properly configured environment, then test HTTPS, persistent storage, backup restore, and performance on slower mobile devices.

## Engineering map and guardrails

| Area                              | Where to start                                                                                                                                                       |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Routing, shell and UI             | `src/routes.tsx`, `src/App.tsx`, `src/components/`, `src/components/ui/`, `src/finance-ui.css`                                                                       |
| Learn and bilingual content       | `src/components/Learn.tsx`, `src/components/EducationV2.tsx`, `shared/course.ts`, `shared/education.ts`, `shared/locales/{id,en}/course.json`, `server/education.ts` |
| Ledger, plans and charts          | `shared/finance.ts`, `server/{ledger,autonomy,obligations,v2,analytics}.ts`, [financial accounting](FINANCIAL_ACCOUNTING.md)                                         |
| Assistant and provider boundaries | `server/{provider,qwen,ai-tools,product-help}.ts`, `src/components/NaturalEntry.tsx`                                                                                 |
| Demo and verification             | `scripts/{seed-student,student-history}.ts`, `scripts/ux-browser-qa.mjs`, `tests/`                                                                                   |

- Stack: React 19, TypeScript, Vite, Tailwind v4, Radix and locally owned shadcn-style components. Express serves the API and the production build. SQLite uses `node:sqlite`, and the frontend and backend share **API contract v3**.
- Financial writes must conserve integer IDR, honor account ownership and reserved funds, maintain ledger/envelope reconciliation, and be idempotent under retry. Preserve correction audit trails and distinguish internal movements from cash flow.
- Keep Bahasa Indonesia and English in parity. Preserve existing lesson IDs, account progress, and source status if Learn changes. Keep demo data clearly labeled and separated from real accounts.

## Running and verifying the handover

```bash
npm ci
npm run dev
npm run typecheck
npm test
npm run build
```

- Local defaults: app `http://localhost:5173`, backend `http://127.0.0.1:3001`; `GET /api/health` through the app should report contract v3. Follow the launcher’s printed ports. Use a supported Node 22 release; the verification environment used upstream Node 22 for the test runner because its bundled host build had a broken internal glob dependency.
- The latest verified baseline before this handover was **59 passing automated tests**, a passing typecheck and production build, and English desktop and Indonesian mobile Playwright flows. Demo ledger totals and empty December were checked separately. See [UX implementation report](UX_IMPLEMENTATION_REPORT.md) for detailed smoke-test setup. Provider fixture checks do not verify live inference or email delivery.
- To create the Test scenario locally, set `FINCHECK_DEMO_PASSWORD` and run `npm run demo:student`. Use `--refresh-demo` only to replace that labeled account’s existing financial history; the command backs up the database before replacement. New accounts otherwise start empty. See the [README](../README.md) for configuration and a repeatable run.
- Never commit runtime databases, backups, `.env` files, session tokens, reset links, or personal financial exports.
