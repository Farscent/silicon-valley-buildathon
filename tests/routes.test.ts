import assert from "node:assert/strict";
import { test } from "node:test";
import { matchRoute, nextDestination } from "../src/routes.tsx";

test("routed sign-in returns to valid private paths and ignores unsafe or circular destinations", () => {
  assert.equal(
    nextDestination("/transactions?month=2026-04"),
    "/transactions?month=2026-04",
  );
  assert.equal(nextDestination("/learn/buffer"), "/learn/buffer");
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
