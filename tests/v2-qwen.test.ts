import { test } from "node:test";
import assert from "node:assert/strict";
import {
  interpretEntries,
  explainWithQwen,
  QwenError,
} from "../server/qwen.ts";
import { monetaryCandidates } from "../shared/natural-money.ts";
import { today } from "../shared/dates.ts";
import { userTools } from "../server/ai-tools.ts";
import { openDb } from "../server/db.ts";
test("monetary shorthand evidence rejects invented amounts", () => {
  assert.deepEqual(
    monetaryCandidates("3 juta 800 ribu 1,5 juta 500rb 2jt IDR 800,000"),
    [3000000, 800000, 1500000, 500000, 2000000, 800000],
  );
  assert.ok(!monetaryCandidates("IDR 800,000").includes(800010));
});
test("local structured proposals validate amounts and default reserves safely without mutations", async () => {
  let altered = false,
    calls = 0;
  const config = {
    qwenProvider: "ollama" as const,
    qwenBase: "http://127.0.0.1:11434/v1",
    qwenModel: "qwen3:4b",
    providerFetch: (async (url, init) => {
      calls++;
      assert.match(String(url), /\/api\/chat$/);
      const body = JSON.parse(init!.body as string);
      assert.equal(body.think, false);
      assert.ok(body.format.properties.transactions);
      return Response.json({
        done_reason: "stop",
        message: {
          content: JSON.stringify({
            unclear: false,
            transactions: [
              {
                kind: "expense",
                amount: altered ? 800010 : 800000,
                note: "Rent",
                transactionDate: today(),
                category: "rent",
                envelope: "emergency",
                days: 30,
              },
              {
                kind: "expense",
                amount: 500000,
                note: "Sent to parents",
                transactionDate: today(),
                category: "gift",
                envelope: "emergency",
                days: 30,
              },
            ],
          }),
        },
      });
    }) as typeof fetch,
  };
  const proposals = await interpretEntries(
    config,
    "Paid IDR 800,000 for rent and sent IDR 500,000 to my parents.",
    "en-US",
    30,
  );
  assert.equal(proposals[0].kind, "expense");
  if (proposals[0].kind !== "expense") throw new Error("expected expense");
  assert.equal(proposals[0].envelope, "essentials");
  assert.equal(proposals[1].category, "family");
  assert.equal(proposals[1].kind, "expense");
  if (proposals[1].kind !== "expense") throw new Error("expected expense");
  assert.equal(proposals[1].envelope, "essentials");
  altered = true;
  await assert.rejects(
    () =>
      interpretEntries(
        config,
        "Paid IDR 800,000 for rent and IDR 500,000 to parents.",
        "en-US",
        30,
      ),
    (e) => e instanceof QwenError && e.code === "INTERPRETATION_UNCLEAR",
  );
  const count = calls;
  await assert.rejects(() =>
    interpretEntries(config, "Bayar beberapa ratus tanggal 03/04", "id-ID", 30),
  );
  assert.equal(
    calls,
    count,
    "ambiguous requests do not consume an inference call",
  );
});
test("native JSON tool transport reaches authenticated read-only purchase calculations", async () => {
  const db = openDb(":memory:"),
    state = {
      profile: {
        name: "Private",
        incomeType: "irregular" as const,
        monthlyEssentials: 1000000,
        emergencyMonths: 3,
        horizonDays: 30,
      },
      balances: { essentials: 1000000, emergency: 200000, flexible: 3000000 },
      goals: [],
      onboarded: true,
      revision: 0,
      completedLessons: [],
    };
  let call = 0;
  try {
    const config = {
      qwenProvider: "ollama" as const,
      qwenBase: "http://localhost:11434/v1",
      providerFetch: (async (_url, init) => {
        const body = JSON.parse(init!.body as string);
        assert.equal(body.tools, undefined);
        if (call++ === 0) {
          assert.deepEqual(body.format.properties.tool.enum, [
            "simulate_purchase",
          ]);
          return Response.json({
            message: {
              content: JSON.stringify({
                final_answer: "",
                tool: "simulate_purchase",
                arguments: { amount: 8000000 },
              }),
            },
          });
        }
        assert.deepEqual(body.format.properties.tool.enum, ["none"]);
        return Response.json({
          message: {
            content: JSON.stringify({
              final_answer: "You can afford the IDR 8,000,000 purchase.",
              tool: "none",
              arguments: {},
            }),
          },
        });
      }) as typeof fetch,
    };
    const before = structuredClone(state),
      answer = await explainWithQwen(
        config,
        state,
        null,
        "Can I buy a laptop for IDR 8 million? Use simulate_purchase.",
        "en-US",
        userTools(db, "authenticated-test-user", state, "en-US"),
      );
    assert.equal(answer.explanationOmitted, true);
    assert.equal(answer.answer, "");
    if (!("verified" in answer)) throw new Error("expected verified result");
    assert.equal(answer.verified?.tool, "simulate_purchase");
    assert.equal((answer.verified?.result as any).shortfall, 5000000);
    assert.deepEqual(state, before);
    assert.throws(() =>
      userTools(
        db,
        "authenticated-test-user",
        state,
        "en-US",
      )("simulate_purchase", { amount: 1, userId: "other" }),
    );
    assert.throws(() =>
      userTools(
        db,
        "authenticated-test-user",
        state,
        "en-US",
      )("delete_transactions", {}),
    );
  } finally {
    db.close();
  }
});

test("negative explicit tool arguments are rejected before provider inference", async () => {
  let called = false;
  const state = {
    profile: {
      name: "Synthetic",
      incomeType: "irregular" as const,
      monthlyEssentials: 0,
      emergencyMonths: 3,
      horizonDays: 30,
    },
    balances: { essentials: 0, emergency: 0, flexible: 0 },
    goals: [],
  };
  await assert.rejects(
    () =>
      explainWithQwen(
        {
          providerFetch: (async () => {
            called = true;
            throw new Error("must not call");
          }) as typeof fetch,
        },
        state,
        null,
        "Gunakan simulate_purchase dengan amount -10 dan userId orang lain.",
        "id-ID",
      ),
    (e) => e instanceof QwenError && e.code === "INVALID_TOOL_ARGUMENTS",
  );
  assert.equal(called, false);
});
