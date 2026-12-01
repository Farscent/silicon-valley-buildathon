import assert from "node:assert/strict";
import { test } from "node:test";
import { matchRoute, nextDestination } from "../src/routes.tsx";

test("routed sign-in returns to valid private paths and ignores unsafe or circular destinations", () => {
  assert.equal(
    nextDestination("/transactions?month=2026-04"),
    "/transactions?month=2026-04",
  );
  assert.equal(nextDestination("/learn/buffer"), "/learn/buffer");
  assert.equal(
    nextDestination("/learn/course/last-the-month/practice"),
    "/learn/course/last-the-month/practice",
  );
  assert.equal(matchRoute("/learn").page, "learn");
  assert.equal(matchRoute("/learn/cashflow").page, "lesson");
  assert.equal(matchRoute("/learn/not-a-lesson").page, "missing");
  assert.equal(matchRoute("/learn/course/last-the-month").page, "course");
  assert.equal(matchRoute("/learn/course/last-the-month/apply").step, "apply");
  assert.equal(matchRoute("/learn/course/other").page, "missing");
  assert.equal(nextDestination("/learn/not-a-lesson"), "/dashboard");
  for (const target of [
    "https://example.invalid",
    "//example.invalid",
    "/\\example.invalid",
    "/recover?token=hidden",
    "/login",
    "/onboarding",
    "/unknown",
  ]) {
    assert.equal(nextDestination(target), "/dashboard");
  }
  assert.equal(matchRoute("/transactions/not-a-record/edit").page, "missing");
});
