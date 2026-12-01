# FinCheck internationalization

## Resources and runtime

The existing React/Vite architecture is preserved. This small app uses an equivalent centralized React internationalization layer rather than adding a framework migration or a second external runtime. `src/i18n/index.ts` exposes reactive `useLocale`, `getLocale`, `setLocale`, and `t(key, values)` utilities backed by matching JSON catalogs. `useSyncExternalStore` updates the existing component tree without remounting the current page or resetting forms.

- `src/i18n/locales/{id,en}/ui.json`: navigation, forms, onboarding, balances, goals, transactions, simulations, assistant UI, states, notices, consent, accessibility labels, and native validation messages.
- `shared/locales/{id,en}/education.json`: all four lessons, objectives, bodies, questions, answer choices, correct-answer explanations, and terminology definitions.
- `shared/locales/{id,en}/finance.json`: deterministic allocation explanations and local/Qwen fallback notices.
- `shared/errors.ts`: stable API error codes with localized display text.
- `shared/locale.ts`: locale normalization, interpolation, and IDR/date formatting shared by frontend and backend.

Default locale is `id-ID`; supported alternative is `en-US`. Interpolation uses `{{name}}`. Plural keys use `_one` and `_other`, chosen through `Intl.PluralRules`; numeric interpolation uses the current number format. Dates use `Intl.DateTimeFormat`. Currency remains IDR: Indonesian displays rupiah grouping; English displays `IDR` with English grouping. Never translate or format numbers before persistence.

## Preference persistence

Before authentication, only `fincheck.locale` is stored in local storage. No financial data is stored there. Registration captures the selected locale. The authenticated `/api/preferences` endpoint stores the preference in a separate user-owned table. It changes neither account financial JSON nor revisions/events. On initial account load/sign-in, the saved account preference is restored. Language changes while signed in update the interface immediately and persist asynchronously; failure is disclosed as device-only persistence, with a retry instruction. Multiple accounts retain separate server preferences.

Document language, title, description, and manifest link follow the selected locale. Both manifests retain the same application ID and FinCheck brand. The public shell and both localized manifests are available offline. A full offline reload does not expose private records.

## Maintenance contract

1. Add the same semantic key and interpolation variables to both UI dictionaries. Reuse existing keys for shared actions. Do not put hardcoded Indonesian/English conditionals inside components.
2. Keep user-generated names, notes, and historical AI conversation content intact. They are content, not interface copy. New Qwen replies use the selected locale, unless the user explicitly asks for another language.
3. Keep categories (`essentials`, `emergency`, `flexible`, `goal`), page IDs, income types, event kinds, lesson IDs, and correct-answer indices unchanged. Translations never become storage identifiers.
4. Use `formatMoney`/`formatDate` for display and numeric values for API payloads. `allocate` must never branch on locale.
5. Preserve lesson IDs `buffer`, `irregular`, `debt`, `safety`. Completion is stored once per ID, independent of content language.
6. API errors must have a stable code in the shared error catalog. Show localized messages while retaining status and request ID for development diagnostics. Do not show raw provider errors or stack traces.
7. Run `npm test`, `npm run typecheck`, `npm run build`, and both-language browser workflows after changes. Automated tests check key parity, placeholder parity, static translation references, lesson invariants, IDR formatting, and arithmetic independence.

## Qwen boundary

The browser sends `X-FinCheck-Locale` on API requests and the chosen locale in AI requests. The server sets a default response-language instruction while explicitly allowing user-requested language overrides. Natural-language interpretation accepts either language and returns stable numeric/category fields. Qwen can ask only for an allowlisted, validated read-only simulation. Both directions of provider context omit personal identifiers and goal names. The deterministic engine remains authoritative. Live provider behavior requires a valid DashScope key and is not inferred from fixture tests.

## V2 maintenance
New UI copy uses `v2.*`, `edu.*` and `account.*` keys in both UI catalogs. Education resources live in `shared/locales/{id,en}/education-v2.json`; legacy education JSON remains for compatibility. Catalog metadata and numeric exercises live in `shared/education.ts`; IDs, answer mappings and numbers are locale-independent. Every lesson has three questions, rotated deterministically with identical answer indices in both languages. Dates use explicit Jakarta formatting; currency remains IDR. API error codes include ledger reconciliation, reservations, bill status and account recovery failures.

Use UTF-8 for files **and shell stdin pipelines** (`$OutputEncoding=[System.Text.UTF8Encoding]::new()` in Windows PowerShell) or use apply_patch. Otherwise mathematical operators and apostrophes can be corrupted before Python receives the input. Test both catalogs and inspect rendered worked examples. Never translate user descriptions or database identifiers.
