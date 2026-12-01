import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
const { chromium } = await import(
  pathToFileURL(process.env.PLAYWRIGHT_MODULE).href
);
const browser = await chromium.launch({ channel: "chrome", headless: true }),
  base = process.env.QA_BASE_URL || "http://127.0.0.1:3017";
const reports = [];
await mkdir("output/playwright", { recursive: true });
try {
  for (const locale of ["id", "en"]) {
    const context = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
      }),
      page = await context.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const strings = JSON.parse(
        await readFile(`src/i18n/locales/${locale}/ui.json`, "utf8"),
      ),
      T = (k) => strings[k],
      lang = locale === "id" ? "id-ID" : "en-US";
    const request = async (path, body) => {
        const r = await context.request.fetch(base + "/api" + path, {
          method: body ? "POST" : "GET",
          data: body,
          headers: { "x-fincheck-locale": locale === "id" ? "id-ID" : "en-US" },
        });
        const v = await r.json();
        assert.ok(r.ok(), JSON.stringify(v));
        return v.data;
      },
      state = () => request("/state");
    const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date()),
      current = today.slice(0, 7),
      past = new Date(
        Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 2, 1),
      )
        .toISOString()
        .slice(0, 7),
      commandId = () => crypto.randomUUID();
    await request("/auth/register", {
      name: "V2 QA",
      email: `v2-${locale}-${Date.now()}@example.invalid`,
      password: "LongPassword123",
      locale: lang,
    });
    await request("/profile", {
      profile: {
        name: "V2 QA",
        incomeType: "irregular",
        monthlyEssentials: 1000,
        emergencyMonths: 1,
        horizonDays: 30,
      },
      initialEmergency: 0,
      revision: 0,
      commandId: commandId(),
    });
    const p = await request("/income/preview", {
      amount: 10000,
      days: 30,
      source: "Historical income",
      transactionDate: past + "-01",
    });
    await request("/income/confirm", {
      amount: 10000,
      days: 30,
      source: "Historical income",
      transactionDate: past + "-01",
      revision: p.revision,
      commandId: commandId(),
    });
    await request("/movements", {
      envelope: "essentials",
      amount: 200,
      note: "Groceries QA",
      category: "food",
      transactionDate: past + "-02",
      commandId: commandId(),
    });
    await page.goto(base);
    await page
      .getByRole("heading", {
        name: T("ui.your_financial_overview"),
        exact: true,
      })
      .waitFor();
    async function nav(k) {
      const menu = page.getByRole("button", {
        name: T("ui.open_navigation"),
        exact: true,
      });
      if (await menu.isVisible()) await menu.click();
      await page.getByRole("button", { name: T(k), exact: true }).click();
    }
    await nav("ui.transactions");
    await page.getByLabel(T("v2.period"), { exact: true }).fill(past);
    await page
      .locator(".history-row")
      .filter({ hasText: "Groceries QA" })
      .waitFor();
    const before = await state();
    await page
      .getByRole("button", { name: T("v2.current"), exact: true })
      .click();
    await page.getByLabel(T("v2.period"), { exact: true }).fill(past);
    assert.deepEqual((await state()).balances, before.balances);
    assert.equal(
      (await request("/transactions?month=" + past)).summary.netCashFlow,
      9800,
    );
    await page
      .locator(".history-row")
      .filter({ hasText: "Groceries QA" })
      .getByRole("button")
      .click();
    const correction = page.locator(".correction");
    await correction.getByLabel(T("v2.amount"), { exact: true }).fill("300");
    await correction
      .getByLabel(T("v2.description"), { exact: true })
      .fill("Corrected groceries");
    await correction
      .getByRole("button", { name: T("v2.preview"), exact: true })
      .click();
    await correction
      .getByRole("button", { name: T("v2.confirm"), exact: true })
      .waitFor();
    assert.equal((await state()).balances.essentials, 800);
    await correction
      .getByRole("button", { name: T("v2.confirm"), exact: true })
      .click();
    await page
      .locator(".history-row")
      .filter({ hasText: "Corrected groceries" })
      .waitFor();
    assert.equal((await state()).balances.essentials, 700);
    await nav("ui.financial_plan");
    const bills = page.locator("section.panel").filter({
      has: page.getByRole("heading", { name: T("v2.bills"), exact: true }),
    });
    await bills.getByText(T("v2.addBill"), { exact: true }).first().click();
    await bills.getByLabel(T("v2.billName"), { exact: true }).fill("QA rent");
    await bills.getByLabel(T("v2.amount"), { exact: true }).last().fill("500");
    await bills
      .getByLabel(T("v2.frequency"), { exact: true })
      .selectOption("once");
    await bills
      .getByRole("button", { name: T("v2.addBill"), exact: true })
      .click();
    const bill = bills.locator(".bill-row").filter({ hasText: "QA rent" });
    await bill.waitFor();
    await bill.getByLabel(T("v2.reserved"), { exact: true }).fill("500");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/planning?") && r.ok()),
      bill.getByRole("button", { name: T("v2.reserve"), exact: true }).click(),
    ]);
    await bill.locator('input[name="amount"]').last().fill("200");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/planning?") && r.ok()),
      bill.getByRole("button", { name: T("v2.pay"), exact: true }).click(),
    ]);
    const instance = (await request("/bills?month=" + current)).instances[0];
    assert.equal(instance.paid, 200);
    assert.equal(instance.reserved, 300);
    assert.equal(instance.remaining, 300);
    await nav("ui.transactions");
    await page
      .locator(".history-row")
      .filter({ hasText: "QA rent" })
      .getByRole("button")
      .click();
    const billCorrection = page.locator(".correction");
    await billCorrection
      .getByLabel(T("v2.amount"), { exact: true })
      .fill("100");
    await billCorrection
      .getByRole("button", { name: T("v2.preview"), exact: true })
      .click();
    await billCorrection
      .getByRole("button", { name: T("v2.confirm"), exact: true })
      .waitFor();
    assert.equal((await state()).balances.essentials, 500);
    await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/transactions?") && r.ok(),
      ),
      billCorrection
        .getByRole("button", { name: T("v2.confirm"), exact: true })
        .click(),
    ]);
    const correctedBill = (await request("/bills?month=" + current))
      .instances[0];
    assert.equal(correctedBill.reserved, 400);
    assert.equal(correctedBill.paid, 100);
    assert.equal((await state()).balances.essentials, 600);
    await nav("ui.learn");
    const catalog = await request("/education"),
      lesson = catalog.lessons.find((l) => l.id === "cashflow");
    const beforeExercise = await state();
    await page
      .locator(".lesson")
      .getByText(T("edu.calculator"), { exact: true })
      .click();
    await page.locator('.lesson input[name="base"]').fill("1500000");
    await page.locator('.lesson input[name="factor"]').fill("1400000");
    await page
      .getByRole("button", { name: T("edu.calculate"), exact: true })
      .click();
    assert.equal(
      await page.locator(".lesson output").innerText(),
      new Intl.NumberFormat(lang, {
        style: "currency",
        currency: "IDR",
        currencyDisplay: locale === "en" ? "code" : "symbol",
        maximumFractionDigits: 0,
      }).format(100000),
    );
    assert.deepEqual((await state()).balances, beforeExercise.balances);
    for (const q of lesson.questions)
      await page
        .getByRole("radio", { name: q.options[q.answer], exact: true })
        .check();
    await page
      .getByRole("button", { name: T("edu.check"), exact: true })
      .click();
    await page.getByText(T("edu.complete"), { exact: false }).waitFor();
    assert.ok((await state()).completedLessons.includes("cashflow"));
    const financial = await state();
    await page
      .getByRole("button", {
        name: locale === "id" ? "English" : "Bahasa Indonesia",
        exact: true,
      })
      .first()
      .click();
    await page.waitForFunction(
      (v) => document.documentElement.lang === v,
      locale === "id" ? "en-US" : "id-ID",
    );
    assert.deepEqual((await state()).balances, financial.balances);
    assert.deepEqual(
      (await state()).completedLessons,
      financial.completedLessons,
    );
    await page
      .getByRole("button", {
        name: locale === "id" ? "Bahasa Indonesia" : "English",
        exact: true,
      })
      .first()
      .click();
    for (const route of ["ui.transactions", "ui.financial_plan", "ui.learn"]) {
      await nav(route);
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 1000 });
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
          `${locale} ${route} overflow ${width}`,
        );
        assert.ok(
          !/\b(?:ui|v2|edu|account)\.[a-z_]+/.test(
            await page.locator("body").innerText(),
          ),
          "raw translation key",
        );
      }
      await page.setViewportSize({ width: 390, height: 900 });
      await page.screenshot({
        path: `output/playwright/v2-${locale}-${route.split(".")[1]}.png`,
        fullPage: true,
        animations: "disabled",
      });
    }
    assert.deepEqual(errors, []);
    reports.push({
      locale,
      passed: true,
      monthlyArchive: true,
      correction: true,
      billReservationAndPayment: true,
      linkedBillCorrection: true,
      quizAndLocalePreservation: true,
      deterministicBudgetExercise: true,
      widths: [320, 390, 768, 1440],
    });
    await context.close();
  }
} finally {
  await browser.close();
  await writeFile(
    "output/playwright/v2-browser-report.json",
    JSON.stringify(reports, null, 2),
  );
}
console.log(JSON.stringify(reports, null, 2));
