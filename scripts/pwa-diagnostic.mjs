import { pathToFileURL } from "node:url";
const { chromium } = await import(
  pathToFileURL(process.env.PLAYWRIGHT_MODULE).href
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  page.on("console", (m) => console.log(m.type(), m.text()));
  await page.goto("http://127.0.0.1:3002");
  console.log(
    await page.evaluate(async () => {
      try {
        const r = await navigator.serviceWorker.register("/sw.js");
        const worker = r.installing ?? r.waiting ?? r.active;
        if (worker?.state === "installing")
          await new Promise((resolve) => {
            worker.addEventListener("statechange", () => {
              if (worker.state !== "installing") resolve();
            });
            setTimeout(resolve, 10000);
          });
        const keys = await caches.keys();
        return {
          scope: r.scope,
          active: r.active?.state,
          installing: r.installing?.state,
          worker: worker?.state,
          controller: !!navigator.serviceWorker.controller,
          caches: await Promise.all(
            keys.map(async (k) => ({
              key: k,
              entries: (await (await caches.open(k)).keys()).map((r) => r.url),
            })),
          ),
        };
      } catch (e) {
        return String(e);
      }
    }),
  );
} finally {
  await browser.close();
}
