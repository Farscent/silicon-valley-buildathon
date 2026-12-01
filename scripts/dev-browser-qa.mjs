import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const { chromium } = await import(
  pathToFileURL(process.env.PLAYWRIGHT_MODULE).href
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.QA_BASE_URL ?? "http://127.0.0.1:5180");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page
    .getByRole("heading", { name: "Start where you are.", exact: true })
    .waitFor();
  const result = await page.evaluate(async () => {
    const response = await fetch("/api/health");
    return { status: response.status, body: await response.json() };
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.data.application, "fincheck");
  await page.reload();
  assert.equal(await page.locator("html").getAttribute("lang"), "en-US");
  await page.goto(process.env.QA_UNAVAILABLE_URL ?? "http://127.0.0.1:5190");
  await page
    .getByRole("alert")
    .filter({ hasText: "Server belum dapat dihubungi" })
    .waitFor();
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "The API server is unavailable" })
    .waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Development UI, proxy health, persisted language, and bilingual unavailable-backend errors passed in Chrome.",
  );
} finally {
  await browser.close();
}
