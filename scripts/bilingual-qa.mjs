// Uses a disposable local QA database. No real provider or personal records are needed.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
if (!process.env.PLAYWRIGHT_MODULE)
  throw new Error("Set PLAYWRIGHT_MODULE to playwright/index.mjs.");
const { chromium } = await import(
  pathToFileURL(process.env.PLAYWRIGHT_MODULE).href
);
const resources = {};
for (const lang of ["id-ID", "en-US"])
  resources[lang] = JSON.parse(
    await readFile(
      `src/i18n/locales/${lang === "id-ID" ? "id" : "en"}/ui.json`,
      "utf8",
    ),
  );
const education = {};
for (const lang of ["id-ID", "en-US"])
  education[lang] = JSON.parse(
    await readFile(
      `shared/locales/${lang === "id-ID" ? "id" : "en"}/education-v2.json`,
      "utf8",
    ),
  );
const base = process.env.QA_BASE_URL ?? "http://127.0.0.1:3002";
const browser = await chromium.launch({ channel: "chrome", headless: true });
await mkdir("output/playwright", { recursive: true });
const results = [];
try {
  for (const initial of ["id-ID", "en-US"]) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1050 },
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    let lang = "id-ID";
    const T = (key) => resources[lang][key];
    const click = (key) =>
      page.getByRole("button", { name: T(key).trim(), exact: true }).click();
    const check = (key) =>
      page.getByText(T(key).trim(), { exact: true }).first().waitFor();
    const state = () =>
      page.evaluate(async () => {
        const r = await fetch("/api/state", { cache: "no-store" });
        if (!r.ok) throw new Error("State request failed");
        return (await r.json()).data;
      });
    const financial = (s) => ({
      profile: s.profile,
      balances: s.balances,
      goals: s.goals,
      completedLessons: s.completedLessons,
      revision: s.revision,
      events: s.events,
    });
    async function switchTo(value, authenticated = false) {
      if (lang === value) return;
      const button = page
        .getByRole("button", {
          name: value === "en-US" ? "English" : "Bahasa Indonesia",
          exact: true,
        })
        .first();
      if (authenticated)
        await Promise.all([
          page.waitForResponse(
            (r) =>
              r.url().endsWith("/api/preferences") &&
              r.request().method() === "POST",
          ),
          button.click(),
        ]);
      else await button.click();
      lang = value;
      await page.waitForFunction(
        (v) => document.documentElement.lang === v,
        value,
      );
    }
    async function navigate(key) {
      if (
        await page
          .getByRole("button", { name: T("ui.open_navigation"), exact: true })
          .isVisible()
      )
        await click("ui.open_navigation");
      await click(key);
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    async function noOverflow(width) {
      await page.setViewportSize({ width, height: 950 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
        `${initial} overflow at ${width}px`,
      );
      assert.ok(
        !/\b(ui|language|planning|education|simulation|entry)\.[a-z_]/.test(
          await page.locator("body").innerText(),
        ),
        "no raw translation keys",
      );
    }
    try {
      await page.goto(base);
      assert.equal(await page.locator("html").getAttribute("lang"), "id-ID");
      await check("ui.start_where_you_are");
      const email = `fincheck-${Date.now()}-${initial}@example.com`;
      await page
        .getByLabel(T("ui.preferred_name"), { exact: true })
        .fill("Ayu QA");
      await page.getByLabel(T("ui.email"), { exact: true }).fill(email);
      await switchTo("en-US");
      assert.equal(
        await page.getByLabel(T("ui.email"), { exact: true }).inputValue(),
        email,
      );
      await page.reload();
      await check("ui.start_where_you_are");
      assert.equal(await page.locator("html").getAttribute("lang"), "en-US");
      await switchTo(initial);
      await page
        .getByLabel(T("ui.preferred_name"), { exact: true })
        .fill("Ayu QA");
      await page.getByLabel(T("ui.email"), { exact: true }).fill(email);
      await page
        .getByLabel(T("ui.password"), { exact: true })
        .fill("DemoOnlyPassword123");
      await page.screenshot({
        path: `output/playwright/fincheck-auth-${initial}.png`,
        fullPage: true,
        animations: "disabled",
      });
      await click("ui.create_account_begin");
      await check("ui.a_plan_that_starts_with_your_life");
      await page
        .getByLabel(T("ui.monthly_essential_expenses"), { exact: true })
        .fill("2400000");
      await page
        .getByLabel(T("ui.existing_emergency_savings"), { exact: true })
        .fill("2400000");
      await switchTo(initial === "id-ID" ? "en-US" : "id-ID", true);
      assert.equal(
        await page
          .getByLabel(T("ui.monthly_essential_expenses"), { exact: true })
          .inputValue(),
        "2400000",
      );
      await switchTo(initial, true);
      await click("ui.save_open_dashboard");
      await check("ui.your_financial_overview");
      const original = await state();
      await switchTo(initial === "id-ID" ? "en-US" : "id-ID", true);
      assert.deepEqual(financial(await state()), financial(original));
      await switchTo(initial, true);
      await navigate("ui.financial_goals");
      await click("ui.add_goal");
      await page
        .getByLabel(T("ui.goal_name"), { exact: true })
        .fill("Laptop kerja");
      await page
        .getByLabel(T("ui.target_amount"), { exact: true })
        .fill("6000000");
      await page
        .getByLabel(T("ui.target_date"), { exact: true })
        .fill("2027-12-31");
      await Promise.all([
        page.waitForResponse(
          (r) =>
            r.url().includes("/api/goals") &&
            r.request().method() === "POST" &&
            r.ok(),
        ),
        click("ui.save_goal"),
      ]);
      await page
        .getByRole("heading", { name: "Laptop kerja", exact: true })
        .waitFor();
      await click("goals.edit");
      await page
        .getByLabel(T("ui.target_amount"), { exact: true })
        .fill("6500000");
      await Promise.all([
        page.waitForResponse(
          (r) =>
            r.url().includes("/api/goals") &&
            r.request().method() === "POST" &&
            r.ok(),
        ),
        click("ui.save_goal"),
      ]);
      assert.equal((await state()).goals[0].target, 6500000);
      await navigate("ui.financial_plan");
      await page
        .getByLabel(T("ui.income_amount"), { exact: true })
        .fill("5000000");
      await page
        .getByLabel(T("ui.income_source"), { exact: true })
        .fill("Proyek QA");
      await click("ui.preview_allocation");
      await check("ui.confirm_record_income");
      const beforePlan = financial(await state());
      await switchTo(initial === "id-ID" ? "en-US" : "id-ID", true);
      assert.equal(
        await page
          .getByLabel(T("ui.income_amount"), { exact: true })
          .inputValue(),
        "5000000",
      );
      assert.deepEqual(financial(await state()), beforePlan);
      await check("ui.confirm_record_income");
      await switchTo(initial, true);
      await page.screenshot({
        path: `output/playwright/fincheck-plan-${initial}.png`,
        fullPage: true,
        animations: "disabled",
      });
      await click("ui.confirm_record_income");
      await check("ui.income_recorded_the_allocation_has_been_added");
      const funded = await state();
      assert.equal(funded.balances.essentials, 2400000);
      assert.equal(funded.balances.emergency, 3440000);
      assert.equal(funded.goals[0].saved, 1092000);
      assert.equal(funded.balances.flexible, 468000);
      await navigate("ui.transactions");
      await page
        .getByLabel(T("ui.expense_amount"), { exact: true })
        .fill("100000");
      await page
        .getByLabel(T("ui.purpose"), { exact: true })
        .fill("Belanja QA");
      await click("ui.record_expense");
      await check("ui.expense_recorded_your_envelope_balance_has_been");
      await page
        .getByLabel(T("ui.use_funds_from"), { exact: true })
        .selectOption("emergency");
      await page
        .getByLabel(T("ui.expense_amount"), { exact: true })
        .fill("50000");
      await page
        .getByLabel(T("ui.purpose"), { exact: true })
        .fill("Kebutuhan mendesak QA");
      await click("ui.record_expense");
      await check("ui.expense_recorded_your_envelope_balance_has_been");
      assert.equal((await state()).balances.emergency, 3390000);
      await navigate("ui.learn");
      await page
        .locator(".lesson-nav button")
        .filter({ hasText: education[lang].buffer.title })
        .click();
      for (const fieldset of await page
        .locator(".lesson form fieldset")
        .all()) {
        const index = await fieldset.evaluate((el) =>
          Array.from(el.parentElement.querySelectorAll("fieldset")).indexOf(el),
        );
        await fieldset
          .getByRole("radio")
          .nth((3 - index) % 3)
          .check();
      }
      await click("edu.check");
      await check("edu.complete");
      const learned = financial(await state());
      assert.ok(learned.completedLessons.includes("buffer"));
      await switchTo(initial === "id-ID" ? "en-US" : "id-ID", true);
      await page
        .getByRole("heading", {
          name: education[lang].buffer.title,
          exact: true,
        })
        .waitFor();
      assert.deepEqual(financial(await state()), learned);
      await check("edu.complete");
      await switchTo(initial, true);
      await navigate("ui.ai_assistant");
      await page
        .getByLabel(T("ui.your_question"), { exact: true })
        .fill("Mengapa dana darurat lebih dulu?");
      await page.getByRole("checkbox").check();
      await click("ui.explain_my_latest_plan");
      await check("ui.rulesbased_explanation");
      assert.ok(
        !(await page.locator(".assistant-message p").innerText()).includes(
          "ui.",
        ),
      );
      await switchTo(initial === "id-ID" ? "en-US" : "id-ID", true);
      assert.match(
        await page.locator(".assistant-message p").innerText(),
        lang === "en-US" ? /Essentials/ : /Kebutuhan/,
      );
      await switchTo(initial, true);
      await navigate("simulation.title");
      const beforeSimulation = financial(await state());
      await page
        .getByLabel(T("simulation.amount"), { exact: true })
        .fill("100000");
      await page
        .getByLabel(T("simulation.essentials"), { exact: true })
        .fill("4000000");
      await click("simulation.update");
      await page
        .locator(".example .notice")
        .filter({ hasText: T("ui.funding_shortfall") })
        .waitFor();
      assert.deepEqual(financial(await state()), beforeSimulation);
      await navigate("ui.settings");
      await page
        .getByLabel(T("ui.monthly_essential_expenses"), { exact: true })
        .fill("2500000");
      await switchTo(initial === "id-ID" ? "en-US" : "id-ID", true);
      assert.equal(
        await page
          .getByLabel(T("ui.monthly_essential_expenses"), { exact: true })
          .inputValue(),
        "2500000",
      );
      await click("ui.save_changes");
      await check("ui.preferences_saved_your_next_plan_will_use");
      const download = page.waitForEvent("download");
      await click("ui.export_my_data");
      assert.equal((await download).suggestedFilename(), "fincheck-data.json");
      const persisted = lang;
      await page.reload();
      await check("ui.your_financial_overview");
      assert.equal(await page.locator("html").getAttribute("lang"), persisted);
      assert.match(await page.title(), /FinCheck/);
      assert.equal((await state()).locale, persisted);
      await page.screenshot({
        path: `output/playwright/fincheck-desktop-${lang}.png`,
        fullPage: true,
        animations: "disabled",
      });
      for (const width of [320, 390, 768, 1440]) await noOverflow(width);
      await noOverflow(390);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: `output/playwright/fincheck-mobile-${lang}.png`,
        fullPage: true,
        animations: "disabled",
      });
      await navigate("ui.financial_plan");
      await page.getByLabel(T("ui.income_amount"), { exact: true }).fill("1");
      await page
        .getByLabel(T("ui.income_source"), { exact: true })
        .fill("Low income QA");
      await click("ui.preview_allocation");
      await page.locator(".preview .notice").waitFor();
      await page.evaluate(async () => {
        await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("SW timeout")), 15000),
          ),
        ]);
      });
      const cached = await page.evaluate(async () => {
        const urls = [];
        for (const key of await caches.keys())
          urls.push(
            ...(await (await caches.open(key)).keys()).map((r) => r.url),
          );
        return urls;
      });
      assert.ok(!cached.some((url) => url.includes("/api/")));
      assert.ok(cached.some((url) => url.includes("manifest-en")));
      await context.setOffline(true);
      await check("ui.you_are_offline_the_displayed_summary_may");
      assert.ok(
        await page
          .getByRole("button", {
            name: T("ui.preview_allocation"),
            exact: true,
          })
          .isDisabled(),
      );
      await page.reload();
      await check("ui.you_are_offline_reconnect_to_sign_in");
      assert.equal(await page.locator("html").getAttribute("lang"), persisted);
      assert.ok(!(await page.locator("body").innerText()).includes("Ayu QA"));
      await page.screenshot({
        path: `output/playwright/fincheck-offline-${lang}.png`,
        fullPage: true,
        animations: "disabled",
      });
      await context.setOffline(false);
      await check("ui.your_financial_overview");
      await navigate("ui.settings");
      await navigate("ui.home");
      if (
        await page
          .getByRole("button", { name: T("ui.open_navigation"), exact: true })
          .isVisible()
      )
        await click("ui.open_navigation");
      await click("ui.sign_out");
      await check("ui.start_where_you_are");
      await click("ui.sign_in");
      await page.getByLabel(T("ui.email"), { exact: true }).fill(email);
      await page
        .getByLabel(T("ui.password"), { exact: true })
        .fill("DemoOnlyPassword123");
      await click("ui.sign_in");
      await check("ui.your_financial_overview");
      assert.deepEqual(errors, []);
      results.push({
        initial,
        finalLocale: lang,
        passed: true,
        pageErrors: errors,
      });
      console.log(`Passed bilingual workflow starting in ${initial}`);
    } catch (error) {
      await page.screenshot({
        path: `output/playwright/failed-${initial}.png`,
        fullPage: true,
        animations: "disabled",
      });
      await writeFile(
        `output/playwright/failed-${initial}.txt`,
        await page.locator("body").innerText(),
      );
      throw error;
    } finally {
      await context.close();
    }
  }
  await writeFile(
    "output/playwright/bilingual-results.json",
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
