import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
const backend = process.env.PORT?.trim() || "3001",
  frontend = process.env.FRONTEND_PORT?.trim() || "5173";
for (const [name, value] of [
  ["PORT", backend],
  ["FRONTEND_PORT", frontend],
])
  if (!/^\d+$/.test(value) || +value < 1 || +value > 65535) {
    console.error(`[FinCheck dev] ${name} must be between 1 and 65535.`);
    process.exit(1);
  }
if (backend === frontend) {
  console.error("[FinCheck dev] PORT and FRONTEND_PORT must be different.");
  process.exit(1);
}
console.log(
  `[FinCheck dev] Frontend http://127.0.0.1:${frontend} → API http://127.0.0.1:${backend}`,
);
const children = [];
let stopping = false;
let readiness;
function stop(code) {
  if (stopping) return;
  stopping = true;
  clearInterval(readiness);
  for (const child of children) child.kill("SIGTERM");
  process.exitCode = code;
}
function launch(label, args) {
  const child = spawn(process.execPath, args, {
    stdio: "inherit",
    env: {
      ...process.env,
      FINCHECK_DEV: "1",
      PORT: backend,
      FRONTEND_PORT: frontend,
    },
  });
  children.push(child);
  child.on("error", (error) => {
    console.error(
      `[FinCheck dev] ${label} failed to start (${error.code ?? error.name}).`,
    );
    stop(1);
  });
  child.on("exit", (code, signal) => {
    if (!stopping) {
      console.error(
        `[FinCheck dev] ${label} exited (${signal ?? code}); stopping both services.`,
      );
      stop(code || 1);
    }
  });
  return child;
}
launch("API", ["--import", "tsx", "server/index.ts"]);
launch("Vite", ["node_modules/vite/bin/vite.js", "--configLoader", "runner"]);
const started = Date.now();
readiness = setInterval(async () => {
  try {
    const r = await fetch(`http://127.0.0.1:${backend}/api/health`, {
      signal: AbortSignal.timeout(1500),
    });
    const body = await r.json();
    if (body?.success && body?.data?.application === "fincheck") {
      console.log(
        "[FinCheck dev] API healthy. Both services remain attached to this terminal.",
      );
      clearInterval(readiness);
    }
  } catch {}
  if (Date.now() - started > 15000) {
    console.error(
      "[FinCheck dev] API health check timed out. Review the startup diagnostics above.",
    );
    clearInterval(readiness);
    stop(1);
  }
}, 1000);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    clearInterval(readiness);
    stop(0);
  });
