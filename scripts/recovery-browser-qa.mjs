import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import express from "express";
import assert from "node:assert/strict";
import { openDb } from "../server/db.ts";
import { createApp } from "../server/app.ts";
const { chromium } = await import(
  pathToFileURL(process.env.PLAYWRIGHT_MODULE).href
);
const browser = await chromium.launch({ channel: "chrome", headless: true }),
  base = process.env.QA_BASE_URL || "http://127.0.0.1:5180",
  reports = [];
await mkdir("output/playwright", { recursive: true });
const dbPath = resolve(`output/recovery-browser-${Date.now()}.sqlite`),
  db = openDb(dbPath),
  app = createApp(db);
app.use(express.static(resolve("dist")));
app.get("/{*path}", (_req, res) => res.sendFile(resolve("dist/index.html")));
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.on("listening", r));
const fixture = `http://127.0.0.1:${server.address().port}`;
try {
  const context = await browser.newContext(),
    page = await context.newPage();
  await page.route("**/api/state", (route) =>
    route.fulfill({
      status: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ success: true, data: { onboarded: false } }),
    }),
  );
  await page.goto(base);
  await page
    .getByRole("button", { name: "English", exact: true })
    .first()
    .click();
  await page.getByText(/The FinCheck backend is out of date/).waitFor();
  assert.ok(
    await page
      .getByRole("button", { name: "Create account & begin", exact: true })
      .isDisabled(),
  );
  await page.unroute("**/api/state");
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await page.waitForFunction(
    () =>
      !document.body.innerText.includes("The FinCheck backend is out of date"),
  );
  assert.ok(
    await page
      .getByRole("button", { name: "Create account & begin", exact: true })
      .isEnabled(),
  );
  await page
    .locator("details")
    .getByText("Account recovery and email verification", { exact: true })
    .click();
  await page
    .getByText(
      "Email recovery is not available on this installation. Contact the operator for a secure recovery link.",
      { exact: true },
    )
    .waitFor();
  assert.ok(
    await page
      .locator("details")
      .getByRole("button", { name: "Continue", exact: true })
      .isDisabled(),
  );
  reports.push({
    actualFrontend: base,
    versionMismatchActionable: true,
    retryClearsStaleError: true,
    unconfiguredEmailClearlyDisabled: true,
  });
  await context.close();
  for (const locale of ["id", "en"]) {
    const strings = JSON.parse(
        await readFile(`src/i18n/locales/${locale}/ui.json`, "utf8"),
      ),
      T = (k) => strings[k],
      context = await browser.newContext(),
      page = await context.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const email = `reset-${locale}@example.invalid`,
      oldPassword = "OldBrowserPassword123",
      newPassword = "NewBrowserPassword456";
    const registered = await context.request.post(
      fixture + "/api/auth/register",
      {
        data: {
          name: "Recovery fixture",
          email,
          password: oldPassword,
          locale: locale === "id" ? "id-ID" : "en-US",
        },
      },
    );
    assert.equal(registered.status(), 201);
    const before = db
      .prepare(
        "SELECT state FROM accounts JOIN users ON accounts.user_id=users.id WHERE users.email=?",
      )
      .get(email).state;
    const cli = await promisify(execFile)(
      process.execPath,
      [
        "--import",
        "tsx",
        "scripts/recover-account.ts",
        "--email",
        email,
        "--origin",
        fixture,
      ],
      {
        env: { ...process.env, NODE_ENV: "test", DATABASE_PATH: dbPath },
        cwd: process.cwd(),
      },
    );
    const link = cli.stdout.trim().split("\n").at(-1);
    // The reset link must work even while this browser still has a valid login session.
    await page.goto(link);
    await page
      .getByLabel(T("account.newPassword"), { exact: true })
      .fill(newPassword);
    await page
      .getByRole("button", { name: T("account.submit"), exact: true })
      .click();
    await page.getByText(T("account.done"), { exact: true }).waitFor();
    assert.equal(new URL(page.url()).search, "");
    assert.equal(
      (await context.request.get(fixture + "/api/state")).status(),
      401,
    );
    await page
      .getByRole("button", { name: T("account.returnToSignIn"), exact: true })
      .click();
    await page
      .getByRole("heading", { name: T("ui.welcome_back"), exact: true })
      .waitFor();
    await page.getByLabel(T("ui.email"), { exact: true }).fill(email);
    await page.getByLabel(T("ui.password"), { exact: true }).fill(newPassword);
    await page
      .getByRole("button", { name: T("ui.sign_in"), exact: true })
      .click();
    await page
      .getByRole("heading", {
        name: T("ui.a_plan_that_starts_with_your_life"),
        exact: true,
      })
      .waitFor();
    assert.equal(
      db
        .prepare(
          "SELECT state FROM accounts JOIN users ON accounts.user_id=users.id WHERE users.email=?",
        )
        .get(email).state,
      before,
    );
    assert.deepEqual(errors, []);
    reports.push({
      locale,
      localResetLink: true,
      worksWhileSignedIn: true,
      oldSessionRevoked: true,
      loginWithNewPassword: true,
      financialDataUnchanged: true,
      pageErrors: errors,
    });
    await page.screenshot({
      path: `output/playwright/recovery-${locale}.png`,
      fullPage: true,
    });
    await context.close();
  }
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  db.close();
  await writeFile(
    "output/playwright/recovery-report.json",
    JSON.stringify(reports, null, 2),
  );
}
console.log(JSON.stringify(reports, null, 2));
