# FinCheck user flow audit

Audit date 2026-12-08 (Jakarta). Screen and code observations are a heuristic assessment. Participant comprehension and accessibility with assistive technologies remain to be measured.

## Information architecture

Public routes are landing, login, register, recovery and illustrative demo. The desktop workspace exposes Home, Transactions, Analytics, Plan, Bills, Goals, Learn and Assistant, plus Help and Settings. Mobile prioritizes Home, Transactions, Plan and Goals, with More for the remaining destinations. Search navigates the workspace. Task routes cover new/edit transaction, adjust plan, new bill, new/edit/contribute/release goal, lesson/course steps and simulations. The router permits recognized same-origin private return destinations and listens for Back/Forward. The selected history month is addressable. [Routes](../src/routes.tsx:5) · [App composition](../src/App.tsx:1825) · [Four design references](../DESIGN.md:53)

```mermaid
flowchart TD
  Public["Landing, Sign in, Register, Recovery, Demo"]
  Public --> Auth["Authenticated workspace"]
  Auth --> Setup["Optional setup and replay"]
  Auth --> Home["Home: recorded balance, spendable and recent activity"]
  Home --> TX["Transactions: month and dated rows"]
  Home --> Plan["Plan and Adjust"]
  Home --> Goals["Goals"]
  TX --> New["Add transaction"]
  Home --> New
  TX --> Edit["Edit route or Delete confirmation"]
  Plan --> Bills["Bills: reserve or log a payment"]
  Auth --> More["Desktop rail / mobile More"]
  More --> Secondary["Analytics, Learn, Assistant, Help, Settings"]
  Secondary --> Simulation["Read-only simulation"]
```

```mermaid
flowchart TD
  Entry["Home / Transactions: Add"]
  Entry --> Income["Income: amount, category, date"]
  Income --> Preview["Recommendation"]
  Preview --> Adjust["Optional custom split or unallocated"]
  Preview --> Commit["Confirm once"]
  Adjust --> Commit
  Entry --> Expense["Expense: amount, category, date"]
  Expense --> Save["Save"]
  Save --> Review{"Protected funds or uncovered amount?"}
  Review -->|Yes| Disclosure["Explain impact and obtain explicit approval"]
  Review -->|No| Ledger["Recorded ledger and updated balances"]
  Disclosure --> Ledger
  Commit --> Ledger
  History["Monthly history"] --> Edit["Edit route"]
  History --> Delete["Delete confirmation"]
  Edit --> Correction{"Consequential correction?"}
  Correction -->|Yes| Check["Preview revised effects"]
  Check --> Ledger
  Correction -->|No| Ledger
  Delete --> Ledger
```

## Current journeys

```mermaid
flowchart LR
  Goals["Goals"] --> GoalAction{"Goal actions"}
  GoalAction --> EditGoal["Create, edit, contribute or release form"]
  GoalAction --> Archive["Archive: keep the reservation"]
  GoalAction --> DeleteGoal["Delete confirmation: release to unallocated"]
  Bills["Bills"] --> NewBill["Create bill and recurrence"]
  Bills --> Reserve["Reserve existing essentials"]
  Bills --> Pay["Open linked expense form"]
  Learn["Learn"] --> Lesson["Lesson, exercise and quiz"]
  Learn --> Course["Course example and saved progress"]
  Assistant["Assistant"] --> Consent["Disclose context and ask"]
  Assistant --> Scenario["Manual read-only simulation"]
  Consent --> Reply["Local explanation or provider output"]
```

Counts estimate semantic actions on the shortest representative path from the named starting screen. Each filled field or deliberate choice counts once, including navigation and confirmation. Defaults, keystrokes, optional help, network waits and retry loops are excluded. Route transitions exclude dialogs and same-page updates. Ranges reflect branches and mobile More. Journeys use source-derived counts rather than instrumented timings. The evidence column distinguishes browser workflow checks from code/API support.

| Journey and start               |                   Actions / route changes | Inputs and knowledge                                                 | Confirmation, recovery, outcome and friction                                                                                 |
| ------------------------------- | ----------------------------------------: | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Register from landing           |                                     5 / 2 | Name, email, password                                                | Submit → onboarding; inline validation and optional verification gate. Password requirements add a choice cost               |
| Sign in from landing            |                                     4 / 2 | Email and password                                                   | Submit → Home or valid requested route; retry or recovery. Expired session requires sign-in                                  |
| Onboarding after registration   |                 1 skip or about 5–9 / 1–2 | Optional opening amount, income regularity and essential estimate    | Save or skip; replay via Help/Settings. Estimating essentials is a learning burden                                           |
| Read Home                       |                                 0–1 / 0–1 | Know the difference between balance and spending room                | Loading/error/empty paths are separate; app relies on user-entered data. Two balances need plain definitions                 |
| Record income from Home         |                                   5–7 / 2 | Income type, IDR amount, category if changed, actual date if changed | Review recommendation then confirm; retry with fresh state after conflict. Split terminology is the main additional decision |
| Record expense from Home        |                                   4–6 / 2 | Amount, category and optional change of actual date/source           | Save directly for ordinary expense; approve protected/shortfall branch; errors retain editable input                         |
| Edit from history               |                                   3–5 / 2 | Row, changed field, impact when consequential                        | Open row menu → Edit → Save, with review when required. A stale revision/reversal conflict needs a refreshed record          |
| Delete from history             |                                     3 / 0 | Row and what funds will change                                       | Row menu → Delete → confirm; blocked reversals need resolution; history refreshes in place                                   |
| Review history from Home        |                                   1–3 / 1 | Month/year and actual dates                                          | Grouped entries plus income/expense/net; empty periods are valid. Internal activity is secondary                             |
| Generate plan from Home         | 1 to inspect / 1, or income journey above | Current assumptions, horizon and obligations                         | Plan shows a current recommendation. New income preview uses entered receipt; writes only on confirmation                    |
| Customize allocations from Plan |                                   3–6 / 2 | Amounts, discretionary funds and protected obligations               | Adjust then save; invalid totals/over-reservations get errors. Vocabulary and reconciliation need explanation                |
| Create goal from Goals          |                                   4–7 / 2 | Name and target, optionally deadline/priority/details                | Save and see progress; an estimate depends on dated target and future contributions                                          |
| Edit goal from Goals            |                                   3–4 / 2 | Action menu and changed value                                        | Save; field errors remain in form                                                                                            |
| Delete goal from Goals          |                                     3 / 0 | Goal and saved amount treatment                                      | Menu → Delete → confirm; release to unallocated and preserve history. Menu hides action until opened                         |
| Manage emergency savings        |                                 1–5 / 1–3 | Target estimate, source and amount as needed                         | View on Home/Plan; adjust with Plan or explicitly approve emergency-funded expense. Protected use is justified friction      |
| Manage bills from Bills         |   4–8 / 2 for create, 2–5 / 0–2 afterward | Name, amount, due date and recurrence; reserve or pay                | Reservations and payments are separate; payment opens transaction flow. Definition changes use end/recreate                  |
| Learn from Home or Learn        |              1–6 plus quiz/exercise / 1–3 | Topic, quiz choices or sample inputs                                 | Feedback/retry and persisted progress. Examples are labeled and leave money untouched                                        |
| Ask assistant                   |                                 3–5 / 1–2 | Question and disclosure/consent; provider optional                   | Submit; labeled local mode or Qwen. Generic fallback on unrelated questions can be misunderstood                             |
| Simulate from Assistant         |                                   3–6 / 1 | Scenario, amount and possibly horizon/essentials                     | View assumptions/results, adjust input and retry. No mutation                                                                |
| Switch language                 |                                   1–2 / 0 | Select Bahasa Indonesia or English                                   | Update locale and HTML language; authenticated preference persists separately from finance/progress                          |

## Previous feedback verification

| Prior friction                                    | Finding                                                                                                                                                                     | Evidence                                                                                                                                                             |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exposed transfers and excessive filters           | Resolved in main IA. Month/year and secondary internal activity replace advanced filters and standalone transfers                                                           | [Transactions view](../src/components/TransactionsV2.tsx:115), [compatibility transfer API](../server/v2.ts:481)                                                     |
| Rigid split and funding labels                    | Resolved mechanically. Custom split, leave unallocated and override expense funding exist. The terms still ask for financial knowledge                                      | [TransactionSheet](../src/components/TransactionsV2.tsx:521), [adjustments](../src/components/MoneyPlan.tsx:426), current UX browser checks                          |
| Complicated corrections and missing goal deletion | Routed Edit and directly discoverable row actions reduce navigation. Goal deletion exists with financial impact disclosure                                                  | [DeleteTransaction](../src/components/TransactionsV2.tsx:444), [GoalView](../src/components/GoalView.tsx:39), ledger correction and goal lifecycle integration tests |
| Redundant steps and weak guidance                 | Main flow simplified, ordinary expenses save directly and tours are replayable. Guidance exists in Help, Learn and contextual suggestions. Comprehension remains unmeasured | [Guide](../src/components/Guide.tsx:271), [product-help](../server/product-help.ts), current UX browser checks                                                       |
| Accounting terminology                            | Partially resolved. Users can still encounter uncovered, unallocated, reserved, funded and net in nearby contexts                                                           | [Home/Plan](../src/components/MoneyPlan.tsx), [Bills](../src/components/BillsV2.tsx)                                                                                 |

## UX findings and proposed journeys

| Priority / effort | Existing → proposed                                                                                                                                          | Benefit and integrity condition                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| P0 / S            | Home shows balance and spending room → retain both and pair each with a short source/coverage label                                                          | Participants can explain which amount they can use. Ledger net, spendable and forecasts retain separate meanings    |
| P0 / M            | Assistant consent → generic local result on failure → consent → question-specific deterministic answer where supported, explicit unavailable state otherwise | Stops users reading the last plan as an answer to an unrelated question. Continue finance workflows during outages  |
| P1 / M            | Add → income preview → several split controls → keep recommendation, one optional customize entry and one explicit confirm                                   | Faster familiar path and real autonomy. Preserve atomic confirmation, readable warnings and unallocated choice      |
| P1 / S            | Add expense → funding labels → save/review → default recommended category funding and explain exception in place                                             | Ordinary spending stays short. Preserve explicit reserve approval and record actual uncovered spending              |
| P1 / S            | History → row menu → Edit → save → make action discoverable and return to original month and focus; preview only consequential effects                       | Short correction with predictable Back and keyboard recovery. Preserve revision guard and audit history             |
| P1 / S            | Goals → menu → Delete → retain concise confirmation showing amount and destination                                                                           | Users can predict reserve release. Preserve audit history and distinguish archive                                   |
| P1 / M            | Bills → reserve/pay → clarify “set money aside” versus “record payment” and show remaining essential need                                                    | Reduce accidental double counting. Reserve remains inside essentials and linked payments count once                 |
| P1 / M            | Help/quiz → separate destination → add brief links from relevant shortfall, emergency and decision states                                                    | Timely learning without interrupting urgent entry; retain lesson IDs and practice isolation                         |
| P2 / M            | Desktop Analytics and mobile More → retain layout references and review task discovery with participants                                                     | Cohesive look without moving power features into daily entry. Compare chart understanding with summary/table access |

The interface provides semantic controls, native inputs, dialog infrastructure, locale labels and reduced-motion CSS. Review visible focus after return from a task, keyboard-only row menu and dialogs, mobile touch target spacing, announcements of refreshed balances/errors and whether analytics summaries provide the same facts as the chart. The audit has no WCAG conformance measurement or screen-reader participant data. Test narrow text at 200% zoom and both languages, without depending on color for financial status. Maintain the four references in [DESIGN.md](../DESIGN.md).

## Browser run and limits

Ran the current [UX smoke script](../scripts/ux-browser-qa.mjs) at 1440×940 (English) and 390×940 (Indonesian) against `npm run dev` and a disposable database. Both runs passed after using a temporary copy with the installed Chrome channel because the default Playwright Chromium executable was absent. Assertions cover sign-up and protected return, completed and skipped setup, income and expense, protected and uncovered expense handling, edits, deletion, allocation adjustment, tours, month history, chart state, locale, Back/Forward, logout and sign-in. Home also passed overflow checks at 320, 390, 768 and 1440 px. The suite's injected provider branch was disabled.

With `npm start` and a second disposable database, targeted Chrome probes rendered the five public routes in both locales and the main private routes at the two representative widths. They verified bill creation and persisted cash-flow quiz completion in both languages. Service-worker activation, no API cache entries and a public-shell offline reload were observed. The older [V2](../scripts/v2-browser-qa.mjs) and [bilingual](../scripts/bilingual-qa.mjs) scripts stopped at dashboard/setup selectors. Their later assertions did not run. Unit/API suites provide separate evidence for linked bill payment and corrections, goal lifecycle, provider failures and other finance/education cases. The audit did not time participant interactions or exercise every loading/error condition visually.

In the desktop Home capture, the “This month” badge is shared by a panel containing monthly flows and a current safe-to-spend figure. Clarify the time basis beside the figures. The desktop Analytics capture similarly benefits from clearer year-versus-selected-month labels next to category totals. In the Indonesian mobile history capture, the date groups and source amounts scan well and row focus is visible. The menu icon still takes a discovery interaction. The mobile landing capture labels the illustrated split and keeps the account actions visible before it. These checks preserve the sage rail, distinctive balance card, dated row hierarchy and separate analytics reference.
