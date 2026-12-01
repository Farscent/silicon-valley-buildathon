import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeResponse, requestJson, ApiError } from "../shared/http.ts";
const json = (body: unknown, status = 200) => Response.json(body, { status });
test("API decoder unwraps only valid successes and supports explicit 204", async () => {
  assert.deepEqual(
    await decodeResponse(json({ success: true, data: { amount: 100 } })),
    { amount: 100 },
  );
  assert.equal(
    await decodeResponse(new Response(null, { status: 204 })),
    undefined,
  );
});
for (const [name, response, code] of [
  [
    "empty success",
    () =>
      new Response("", {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    "EMPTY_RESPONSE",
  ],
  [
    "empty proxy failure",
    () => new Response("", { status: 500 }),
    "EMPTY_RESPONSE",
  ],
  [
    "HTML fallback",
    () =>
      new Response("<!doctype html>", {
        status: 200,
        headers: { "Content-Type": "text/html" },
      }),
    "INVALID_CONTENT_TYPE",
  ],
  [
    "wrong MIME",
    () =>
      new Response('{"success":true,"data":{}}', {
        headers: { "Content-Type": "text/plain" },
      }),
    "INVALID_CONTENT_TYPE",
  ],
  [
    "malformed JSON",
    () =>
      new Response("{", { headers: { "Content-Type": "application/json" } }),
    "INVALID_JSON",
  ],
  ["old incompatible contract", () => json({ ok: true }), "INVALID_RESPONSE"],
  [
    "status/body contradiction",
    () => json({ success: true, data: {} }, 500),
    "INVALID_RESPONSE",
  ],
  ["missing success data", () => json({ success: true }), "INVALID_RESPONSE"],
  [
    "malformed error",
    () => json({ success: false, error: "bad" }, 400),
    "INVALID_RESPONSE",
  ],
] as const)
  test(`API decoder rejects ${name} without inventing data`, async () => {
    await assert.rejects(
      decodeResponse(response(), "en-US"),
      (error) =>
        error instanceof ApiError && error.code === code && !!error.status,
    );
  });
test("errors retain status, code, request ID and localized explanation", async () => {
  const response = json(
    {
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Do not trust arbitrary provider text",
      },
    },
    401,
  );
  response.headers.set("x-request-id", "test-request");
  await assert.rejects(
    decodeResponse(response, "en-US"),
    (error) =>
      error instanceof ApiError &&
      error.status === 401 &&
      error.requestId === "test-request" &&
      error.message === "Please sign in to continue.",
  );
});
test("network and timeout failures are distinguished and localized", async () => {
  const broken = (async () => {
    throw new TypeError("offline");
  }) as typeof fetch;
  await assert.rejects(
    requestJson("/api/state", {}, "en-US", broken),
    (error) =>
      error instanceof ApiError &&
      error.code === "NETWORK_ERROR" &&
      error.status === 0,
  );
  const stalled = ((_url: unknown, init: RequestInit) =>
    new Promise((_resolve, reject) =>
      init.signal!.addEventListener("abort", () =>
        reject(new DOMException("Aborted", "AbortError")),
      ),
    )) as typeof fetch;
  await assert.rejects(
    requestJson("/api/state", {}, "id-ID", stalled, 5),
    (error) =>
      error instanceof ApiError &&
      error.code === "TIMEOUT" &&
      error.message.includes("terlalu lama"),
  );
});
