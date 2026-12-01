// Browser regression against tests/browser-server.ts. Provider responses are test fixtures.
import { pathToFileURL } from "node:url";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const { chromium } = await import(
  pathToFileURL(process.env.PLAYWRIGHT_MODULE).href
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
await mkdir("output/playwright", { recursive: true });
const results = [];
try {
  for (const locale of ["id-ID", "en-US"]) {
    const context = await browser.newContext({
        viewport: { width: 1440, height: 1050 },
      }),
      page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const d = JSON.parse(
      await readFile(
        `src/i18n/locales/${locale === "en-US" ? "en" : "id"}/ui.json`,
        "utf8",
      ),
    );
    const T = (key) => d[key].trim();
    const click = (key) =>
      page.getByRole("button", { name: T(key), exact: true }).click();
    const state = () =>
      page.evaluate(async () => {
        const r = await fetch("/api/state", { cache: "no-store" });
        return (await r.json()).data;
      });
    try {
      await page.goto("http://127.0.0.1:3003");
      if (locale === "en-US")
        await page
          .getByRole("button", { name: "English", exact: true })
          .click();
      await page
        .getByLabel(T("ui.preferred_name"), { exact: true })
        .fill("Provider QA");
      await page
        .getByLabel(T("ui.email"), { exact: true })
        .fill(`provider-${Date.now()}@example.com`);
      await page.getByLabel(T("ui.password")).fill("DemoOnlyPassword123");
      await click("ui.create_account_begin");
      await page
        .getByLabel(T("ui.monthly_essential_expenses"), { exact: true })
        .fill("2400000");
      await click("ui.save_open_dashboard");
      await page
        .getByRole("button", { name: T("ui.financial_plan"), exact: true })
        .waitFor();
      await click("ui.financial_plan");
      await page.getByText(T("entry.title"), { exact: true }).click();
      await page
        .getByLabel(T("entry.text"))
        .fill("Dapat proyek 5 juta untuk 30 hari");
      await page.getByLabel(T("entry.consent")).check();
      await click("entry.interpret");
      await page
        .getByRole("heading", { name: T("entry.review"), exact: true })
        .waitFor();
      assert.equal(
        (await state()).events.filter((e) => e.kind === "income").length,
        0,
        "interpretation does not save",
      );
      await page
        .getByRole("button", { name: T("entry.review"), exact: true })
        .click();
      await page
        .getByRole("button", { name: T("entry.confirm"), exact: true })
        .waitFor();
      assert.equal(
        (await state()).events.filter((e) => e.kind === "income").length,
        0,
        "preview does not save",
      );
      await click("entry.confirm");
      await page.getByText(T("entry.saved"), { exact: true }).waitFor();
      assert.equal(
        (await state()).events.filter((e) => e.kind === "income").length,
        1,
      );
      await click("ui.transactions");
      await page.getByText(T("entry.title"), { exact: true }).click();
      await page.getByLabel(T("entry.text")).fill("Belanja makan 50 ribu");
      await page.getByLabel(T("entry.consent")).check();
      await click("entry.interpret");
      await page
        .getByRole("button", { name: T("entry.review"), exact: true })
        .click();
      await click("entry.confirm");
      await page.getByText(T("entry.saved"), { exact: true }).waitFor();
      assert.equal((await state()).balances.essentials, 2350000);
      await click("ui.ai_assistant");
      const before = await state();
      await page
        .getByLabel(T("ui.your_question"), { exact: true })
        .fill("Bagaimana jika penghasilan 2 juta?");
      await page.getByRole("checkbox").check();
      await page
        .locator(".copilot-main")
        .getByRole("button", { name: T("ui.ai_assistant"), exact: true })
        .click();
      await page.locator(".assistant-message .allocation-bar").waitFor();
      const after = await state();
      assert.deepEqual(after.balances, before.balances);
      assert.equal(after.revision, before.revision);
      assert.equal(after.events.length, before.events.length);
      assert.match(
        await page.locator(".assistant-message p").first().innerText(),
        locale === "en-US"
          ? /read-only simulation/
          : /simulasi tanpa perubahan/,
      );
      await page.screenshot({
        path: `output/playwright/fincheck-qwen-fixture-${locale}.png`,
        fullPage: true,
        animations: "disabled",
      });
      assert.deepEqual(errors, []);
      results.push({
        locale,
        provider: "mocked",
        passed: true,
        flows: [
          "interpret-income",
          "review-no-mutation",
          "confirm-income",
          "interpret-expense",
          "confirm-expense",
          "qwen-tool-simulation-no-mutation",
        ],
      });
    } catch (error) {
      await page.screenshot({
        path: `output/playwright/provider-failure-${locale}.png`,
        fullPage: true,
        animations: "disabled",
      });
      throw error;
    } finally {
      await context.close();
    }
  }
  await writeFile(
    "output/playwright/provider-results.json",
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
