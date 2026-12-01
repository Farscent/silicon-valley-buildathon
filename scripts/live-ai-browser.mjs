import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { writeFile, mkdir } from "node:fs/promises";
if (process.env.FINCHECK_LIVE_AI !== "1")
  throw new Error(
    "Set FINCHECK_LIVE_AI=1 and use a disposable QA database/provider. One chat scenario, maximum two inference calls, no paid calls by default.",
  );
const { chromium } = await import(
    pathToFileURL(process.env.PLAYWRIGHT_MODULE).href
  ),
  base = process.env.QA_BASE_URL || "http://127.0.0.1:3018",
  browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const context = await browser.newContext(),
    page = await context.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const request = async (path, body) => {
    const r = await context.request.fetch(base + "/api" + path, {
      method: body ? "POST" : "GET",
      data: body,
    });
    const v = await r.json();
    assert.ok(r.ok());
    return v.data;
  };
  await request("/auth/register", {
    name: "Live synthetic QA",
    email: `live-${Date.now()}@example.invalid`,
    password: "LongPassword123",
    locale: "en-US",
  });
  await request("/profile", {
    profile: {
      name: "Live synthetic QA",
      incomeType: "irregular",
      monthlyEssentials: 1000000,
      emergencyMonths: 3,
      horizonDays: 30,
    },
    initialEmergency: 0,
    revision: 0,
    commandId: crypto.randomUUID(),
  });
  const preview = await request("/income/preview", {
    amount: 5000000,
    source: "Synthetic income",
    days: 30,
  });
  await request("/income/confirm", {
    amount: 5000000,
    source: "Synthetic income",
    days: 30,
    revision: preview.revision,
    commandId: crypto.randomUUID(),
  });
  await page.goto(base);
  await page.getByRole("button", { name: "AI Assistant", exact: true }).click();
  await page
    .getByLabel("Your question", { exact: true })
    .fill("Can I buy a laptop for IDR 8 million? Use simulate_purchase.");
  await page.locator('.copilot-main input[type="checkbox"]').check();
  const before = await request("/state"),
    start = Date.now();
  const [response] = await Promise.all([
    page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/copilot") && r.request().method() === "POST",
      { timeout: 135000 },
    ),
    page.locator(".copilot-main form button").click(),
  ]);
  const reply = (await response.json()).data;
  assert.equal(reply.mode, "qwen");
  assert.equal(reply.verified.tool, "simulate_purchase");
  assert.equal(reply.verified.result.cost, 8000000);
  const after = await request("/state");
  assert.deepEqual(after.balances, before.balances);
  assert.equal(after.revision, before.revision);
  await page
    .getByText("Verified tool result (read only)", { exact: true })
    .first()
    .waitFor();
  assert.deepEqual(errors, []);
  await mkdir("output/playwright", { recursive: true });
  await page.screenshot({
    path: "output/playwright/live-qwen-assistant.png",
    fullPage: true,
  });
  const report = {
    provider: "ollama",
    model: "qwen3:4b",
    mode: reply.mode,
    tool: reply.verified.tool,
    explanationOmitted: reply.explanationOmitted,
    verified: reply.verified.result,
    latencyMs: Date.now() - start,
    financialStateUnchanged: true,
    pageErrors: errors,
  };
  await writeFile(
    "output/playwright/live-qwen-report.json",
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
