/** Test-only provider fixture. Never used by npm start or npm run dev. */
import express from "express";
import { resolve } from "node:path";
import { createApp } from "../server/app.ts";
import { openDb } from "../server/db.ts";
const providerFetch = (async (_url: unknown, init: RequestInit) => {
  const body = JSON.parse(init.body as string);
  const system = body.messages[0].content as string;
  if (system.startsWith("Interpret one income")) {
    const input = body.messages[1].content as string;
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify(
              input.toLowerCase().includes("belanja")
                ? {
                    kind: "expense",
                    amount: 50_000,
                    note: "Makan QA",
                    envelope: "essentials",
                  }
                : {
                    kind: "income",
                    amount: 5_000_000,
                    note: "Proyek QA",
                    days: 30,
                  },
            ),
          },
        },
      ],
    });
  }
  if (!body.messages.some((m: { role: string }) => m.role === "tool"))
    return Response.json({
      choices: [
        {
          message: {
            content: null,
            tool_calls: [
              {
                id: "qa-tool",
                type: "function",
                function: {
                  name: "simulate_income",
                  arguments: JSON.stringify({ amount: 2_000_000, days: 30 }),
                },
              },
            ],
          },
        },
      ],
    });
  return Response.json({
    choices: [
      {
        message: {
          content: system.includes("natural English")
            ? "This is a read-only simulation. Essentials come first; your recorded balances have not changed."
            : "Ini simulasi tanpa perubahan data. Kebutuhan wajib didahulukan; saldo tercatat tidak berubah.",
        },
      },
    ],
  });
}) as typeof fetch;
const db = openDb(
  process.env.DATABASE_PATH ?? "./output/fincheck-provider-fixture.sqlite",
);
const app = createApp(db, { qwenKey: "test-fixture-only", providerFetch });
app.use(express.static(resolve("dist")));
app.get("/{*path}", (_req, res) => res.sendFile(resolve("dist/index.html")));
const port = Number(process.env.PORT ?? 3003);
const server = app.listen(port, "127.0.0.1", () =>
  console.log(
    `FinCheck QA fixture at http://127.0.0.1:${port} — mocked provider, no external AI requests`,
  ),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () =>
    server.close(() => {
      db.close();
      process.exit(0);
    }),
  );
