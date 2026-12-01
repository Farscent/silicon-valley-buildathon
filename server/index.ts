import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { ports } from "../shared/config.ts";
async function main() {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const { apiPort } = ports(process.env, false);
  const base =
    process.env.QWEN_BASE_URL?.trim() ||
    "https://dashscope-intl.aliyuncs.com/compatible-mode/v1";
  const allowed = new Set([
    "dashscope-intl.aliyuncs.com",
    "dashscope.aliyuncs.com",
    "dashscope-us.aliyuncs.com",
  ]);
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    throw new Error(
      "QWEN_BASE_URL must be an official HTTPS DashScope endpoint.",
    );
  }
  if (
    url.protocol !== "https:" ||
    !allowed.has(url.hostname) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname.replace(/\/$/, "") !== "/compatible-mode/v1"
  )
    throw new Error(
      "QWEN_BASE_URL must use an official HTTPS DashScope /compatible-mode/v1 endpoint.",
    );
  const development = process.env.FINCHECK_DEV === "1";
  const dist = resolve("dist");
  if (!development && !existsSync(resolve(dist, "index.html")))
    throw new Error(
      "Production build missing. Run npm run build before npm start, or use npm run dev.",
    );
  const [{ default: express }, { createApp }, { openDb }] = await Promise.all([
    import("express"),
    import("./app.ts"),
    import("./db.ts"),
  ]);
  // Keep the established filename: rebranding must not replace a user's database.
  const db = openDb(process.env.DATABASE_PATH?.trim() || "./data/ruang.sqlite");
  const app = createApp(db, {
    secureCookie: process.env.COOKIE_SECURE === "true",
    qwenKey: process.env.QWEN_API_KEY?.trim(),
    qwenBase: base.replace(/\/$/, ""),
    qwenModel: process.env.QWEN_MODEL?.trim() || "qwen-plus",
  });
  if (!development) {
    app.use(
      express.static(dist, {
        index: false,
        setHeaders: (res, path) => {
          if (path.endsWith("sw.js"))
            res.setHeader("Cache-Control", "no-cache");
        },
      }),
    );
    app.get("/{*path}", (_req, res) =>
      res.sendFile(resolve(dist, "index.html")),
    );
  }
  const server = app.listen(apiPort, "127.0.0.1");
  server.on("error", (error: NodeJS.ErrnoException) => {
    console.error(
      `[FinCheck startup] ${error.code === "EADDRINUSE" ? `Port ${apiPort} is already in use. Stop the existing API process or choose another PORT.` : `Could not listen on port ${apiPort} (${error.code ?? error.name}).`}`,
    );
    db.close();
    process.exitCode = 1;
  });
  server.on("listening", () => {
    console.log(
      `[FinCheck] ${development ? "API" : "Application"}: http://127.0.0.1:${apiPort}`,
    );
    console.log(`[FinCheck] Health: http://127.0.0.1:${apiPort}/api/health`);
    console.log(
      `[FinCheck] Qwen: ${process.env.QWEN_API_KEY?.trim() ? "configured (server-side)" : "not configured — supported rules-based explanation mode"}`,
    );
  });
  for (const signal of ["SIGTERM", "SIGINT"])
    process.on(signal, () =>
      server.close(() => {
        db.close();
        process.exit(0);
      }),
    );
}
main().catch((error) => {
  console.error(
    "[FinCheck startup]",
    error instanceof Error ? error.message : "Initialization failed.",
  );
  process.exitCode = 1;
});
