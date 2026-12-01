# FinCheck UX audit

## Baseline first

Read the GitHub checkout’s [handover](HANDOVER.md), [product specification](PRODUCT_SPEC.md), accounting rules, app screens/components, SQLite schema and financial commands, AI providers, bilingual catalogs and tests. The unchanged app started on an isolated database. Chromium showed the dashboard after registration, profile setup and income confirmation against the development proxy. Typecheck and build passed; all 52 tests passed on upstream Node 22.23.5 (the host Node 22.22.2 build failed in its internal glob loader).

| Screen | Original friction | Target flow |
|---|---|---|
| Home | Greeting, ornamental sidebar, separate income/expense calls to action; historical receipt breakdown looks like today's balance | Recorded funds and safe-to-spend, one Add transaction action, current allocation, bills, emergency savings and goals |
| Transactions | Standalone expense, AI and transfer forms; advanced filters, comparisons and a multistep “Review correction” workflow | Month/year plus three totals, dated groups and per-row Edit/Delete; a sheet for entry and changes |
| Financial Plan | Receipt planning, charts, projection settings and bills compete; no current plan editor | Current allocation and Adjust allocation; bills and advanced planning progressively disclosed |
| Goals | Persistent setup form; savings actions resemble spending and deletion is absent | Add and edit sheets, direct contribution/release, complete/archive/delete in the goal menu |
| Onboarding | Required profile form asks for planning horizon and emergency assumptions before users can try the product | Skippable, short setup and illustrated categories; optional feature tour with real destinations |
| Education / Assistant | Lessons are substantive but navigation and contextual entry points are uneven; AI needs accurate product instructions | Keep sources and progress; link to relevant lessons and offer an optional assistant with grounded feature help |
| Settings / account | Financial preferences and recovery exist; no obvious way to replay product guidance | Keep account/profile/export controls and add a Help area for setup and tour replay |

Remove manual internal transfers and advanced history controls from primary screens. Keep continuous history, historical plan snapshots, bill links and revision audit. Use “allocation,” “Edit,” “Upcoming bills,” and “Not enough funds” in ordinary flows. Goal deletion releases recorded savings; archive retains them. Allocation changes never count as income or spending. Expenses that already happened remain recordable with an explicit uncovered amount when available funding is insufficient.

## Design direction

Using Damir Sokolovsky’s [Unslop](https://github.com/heydamir/unslop) redline approach (CC BY 4.0): the old dashboard had competing tinted surfaces, uniform cards, promotional copy and a sidebar note that took space from navigation. Preserve Plus Jakarta Sans and FinCheck’s mark, standardize spacing and controls, and reserve color for meaningful amounts and progress.

- **Product:** A daily spending and savings plan for people managing their own rupiah.
- **Character:** Calm, exact, and warm.
- **World:** A household money notebook: paper, ink, and a single emerald marker.
- **Moments:** A balance that is legible at a glance and an allocation strip backed by real records.
- **Signature:** The same allocation strip and labels connect Home to the editable plan.
