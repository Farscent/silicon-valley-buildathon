import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { openDb } from "../server/db.ts";
import { createApp } from "../server/app.ts";
test("adding language preferences preserves legacy financial records and authenticated sessions", async () => {
  const dir = mkdtempSync(join(tmpdir(), "fincheck-legacy-")),
    path = join(dir, "legacy.sqlite");
  let db = openDb(path);
  const user = randomUUID(),
    token = "test-only-existing-session";
  const state = {
    profile: {
      name: "Existing user",
      incomeType: "monthly",
      monthlyEssentials: 3_000_000,
      emergencyMonths: 3,
      horizonDays: 30,
    },
    balances: {
      essentials: 1_234_567,
      emergency: 2_000_000,
      flexible: 987_654,
    },
    goals: [
      {
        id: randomUUID(),
        name: "Existing goal",
        target: 5_000_000,
        saved: 1_000_000,
        deadline: "2099-12-31",
        priority: 1,
      },
    ],
    completedLessons: ["buffer", "safety"],
    onboarded: true,
    revision: 17,
  };
  db.prepare("INSERT INTO users VALUES (?,?,?,?,?)").run(
    user,
    "legacy@example.com",
    "unused-in-session-test",
    "Existing user",
    new Date().toISOString(),
  );
  db.prepare("INSERT INTO accounts VALUES (?,?)").run(
    user,
    JSON.stringify(state),
  );
  db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(
    createHash("sha256").update(token).digest("hex"),
    user,
    Date.now() + 86400000,
  );
  db.exec("DROP TABLE preferences");
  db.close();
  db = openDb(path);
  const server = createApp(db).listen(0, "127.0.0.1");
  await new Promise<void>((r) => server.on("listening", r));
  try {
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`,
      headers = { Cookie: `ruang_session=${token}` };
    const response = await fetch(base + "/api/state", { headers });
    assert.equal(response.status, 200);
    const result = (await response.json()).data;
    assert.equal(result.locale, "id-ID");
    for (const key of Object.keys(state))
      assert.deepEqual(result[key], state[key as keyof typeof state]);
    const saved = await fetch(base + "/api/preferences", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ locale: "en-US" }),
    });
    assert.equal(saved.status, 200);
    assert.equal(
      (
        db.prepare("SELECT state FROM accounts WHERE user_id=?").get(user) as {
          state: string;
        }
      ).state,
      JSON.stringify(state),
    );
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
    db.close();
    assert.ok(resolve(dir).startsWith(resolve(tmpdir()) + sep));
    rmSync(dir, { recursive: true });
  }
});
