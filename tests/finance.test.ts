import { test } from "node:test";
import assert from "node:assert/strict";
import { allocate, type Snapshot } from "../shared/finance.ts";
const state: Snapshot = {
  profile: {
    name: "A",
    incomeType: "irregular",
    monthlyEssentials: 3_000_000,
    emergencyMonths: 3,
    horizonDays: 30,
  },
  balances: { essentials: 0, emergency: 0, flexible: 0 },
  goals: [],
};
test("essentials consume insufficient income and expose the shortfall", () => {
  const p = allocate(state, 1_000_000, 30);
  assert.equal(p.essentials, 1_000_000);
  assert.equal(p.shortfall, 2_000_000);
  assert.equal(p.emergency + p.flexible, 0);
});
test("existing essentials reduce the next funding need and reserves stop at target", () => {
  const p = allocate(
    {
      ...state,
      balances: { essentials: 3_000_000, emergency: 9_000_000, flexible: 0 },
    },
    2_000_000,
    30,
  );
  assert.equal(p.essentials, 0);
  assert.equal(p.emergency, 0);
  assert.equal(p.flexible, 2_000_000);
});
test("starter buffer precedes goals, goals honor priority, and target caps hold", () => {
  const s = {
    ...state,
    goals: [
      {
        id: "g",
        name: "Laptop",
        target: 100_000,
        saved: 90_000,
        deadline: "2027-01-01",
        priority: 1,
      },
    ],
  };
  const p = allocate(s, 10_000_000, 30);
  assert.equal(p.emergency, 3_000_000);
  assert.equal(p.goals[0].amount, 10_000);
  assert.equal(p.flexible, 3_990_000);
});
test("zero income and zero obligations produce no invented money", () => {
  assert.equal(allocate(state, 0, 30).shortfall, 3_000_000);
  const p = allocate(
    { ...state, profile: { ...state.profile, monthlyEssentials: 0 } },
    99,
    7,
  );
  assert.equal(p.flexible, 99);
});
test("conserves every rupiah through 2000 varied scenarios", () => {
  for (let i = 0; i < 2000; i++) {
    const n = (i * 99739) % 25_000_000;
    const p = allocate(
      {
        ...state,
        balances: { essentials: i * 37, emergency: i * 1000, flexible: 0 },
        goals: [
          {
            id: "g",
            name: "Goal",
            target: 5_000_000,
            saved: i * 31,
            deadline: "2027-01-01",
            priority: 1,
          },
        ],
      },
      n,
      (i % 365) + 1,
    );
    assert.equal(
      p.essentials +
        p.emergency +
        p.flexible +
        p.goals.reduce((s, g) => s + g.amount, 0),
      n,
    );
    [
      p.essentials,
      p.emergency,
      p.flexible,
      ...p.goals.map((g) => g.amount),
    ].forEach((v) => assert.ok(Number.isSafeInteger(v) && v >= 0));
  }
});
test("rejects invalid money, horizons, and invalid stored state", () => {
  for (const value of [-1, 0.5, NaN, Infinity, 1e15])
    assert.throws(() => allocate(state, value, 30));
  for (const days of [0, 366, 0.5])
    assert.throws(() => allocate(state, 100, days));
  assert.throws(() =>
    allocate(
      { ...state, balances: { essentials: -1, emergency: 0, flexible: 0 } },
      100,
      30,
    ),
  );
});
