# Project rules

## Architecture
- React and TypeScript frontend; Express API; SQLite on the server. Keep financial calculations pure and shared in `shared/finance.ts`.
- All money is a nonnegative safe integer in Indonesian rupiah. No floating point currency storage. Allocation totals must equal the income event amount.
- Essential obligations, including minimum debt payments, precede emergency savings, goals, and discretionary spending. Shortfalls must be explicit; never promise that insufficient income can be fixed by budgeting.
- Existing envelope balances reduce funding needs. Record one income event and its allocations atomically. Repeated confirmation must be idempotent.
- Each persisted financial resource belongs to a user. Derive ownership from the session, never a client-supplied user ID.

## Security and privacy
- Secrets remain on the server and out of source control, logs, responses, and service-worker caches.
- Hash passwords with scrypt and unique salts. Use random expiring HttpOnly sessions. Reject cross-origin writes. Validate every write and rate-limit authentication and AI calls.
- Cache only public application assets. Never cache API responses, authentication, or private financial information in the service worker.
- Qwen explains a server-calculated plan; it never determines amounts or moves money. Send financial context only after explicit in-app disclosure and consent. No bank integrations or transactions.
- Do not fabricate a working AI connection, live provider verification, research verification, user data, or test results.

## Product and coding conventions
- The product brand is **FinCheck (Financial Check)**. All new user-facing features must support `id-ID` and `en-US`; Indonesian remains the default. Use plain, supportive language without shaming or investment guarantees.
- Every translation key and interpolation variable must exist in both dictionaries. Use `src/i18n` for UI copy and shared locale resources for financial explanations and education. Never scatter language branches through components.
- Money, category IDs, lesson IDs, quiz answer indices, financial calculations, and simulations remain language-independent. IDR stays IDR in both locales. Never store formatted money or translated category labels.
- All JSON endpoints use `{success:true,data}` or `{success:false,error:{code,message,requestId}}`, proper HTTP status and JSON Content-Type. Centralize client decoding; never replace invalid responses with empty objects or invented data. A 204 response must not be parsed.
- Qwen receives the selected response language, respects explicit user language requests, and only has allowlisted read-only simulation tools. AI drafts require user review and confirmation through existing deterministic mutation endpoints.
- Preserve `data/ruang.sqlite` and `ruang_session` as compatibility identifiers. Language preferences belong to the separate preferences table and must not increment financial revisions or reset progress.
- Support irregular income and constrained households. Display essential shortfalls, goal feasibility, and assumptions.
- New accounts start empty. Any illustrative scenario must be labeled and kept out of real account history.
- Accessible labels, focus, errors, pending states, responsive layouts, and reduced-motion support are required.
- TypeScript strict mode; small pure domain functions; schema-validated API inputs; meaningful integration tests for data integrity and account isolation.
- Format source with the installed Prettier CLI. Preserve UTF-8 when reading or writing files in Windows PowerShell; specify the encoding explicitly.
- Preserve unrelated files. Read this file before changes. Update documentation when behavior changes.

## Research
Preserve the distinction between accounts and people, deposits and wealth, survey findings and universal rates. Treat supplied statistics as attributed research context, not verified marketing or demonstrated product impact.

## Commands
`npm install`, `npm run dev`, `npm test`, `npm run typecheck`, `npm run build`, `npm start`.
