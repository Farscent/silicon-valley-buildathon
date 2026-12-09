# FinCheck V1 security and privacy

- Private routes derive identity from expiring HttpOnly, SameSite cookies with hashed session tokens. Passwords use scrypt with per-account salts. Enable Secure cookies on HTTPS. JSON writes enforce the request origin or Fetch Metadata policy before business logic, and rate limits cover authorization and question endpoints.
- The public demo uses a separate cookie and separate in-memory SQLite database for each visitor. The demo cannot accept real-account sign-in, registration, or recovery requests. It expires after two hours, supports explicit reset and exit, and is limited to 48 active workspaces and 300 write requests per workspace. Starting a demo clears the real session cookie in that browser. A restart clears demos and leaves the private ledger intact.
- Assistant consent is evaluated on every personal query. Validated follow-up parameters are kept in memory for at most 15 minutes per session. Raw questions are neither used as training data nor sent to an inference service. Private records are outside the public education index, and the service worker bypasses all API requests.
- The application validates revisions, integer rupiah, session ownership, and financial command payloads. Demo and regular write paths use the same ledger and calculators.
- Production closes new account registration by default. Public demo operation does not establish readiness for unrestricted real financial data. Verify host access controls, encrypted storage, email recovery, backup retention, monitoring, and incident procedures before opening signup. Keep all databases and backups outside the repository and build context.

[Operations and restore](DEPLOYMENT.md)
