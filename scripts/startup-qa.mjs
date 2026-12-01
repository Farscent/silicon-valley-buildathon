import assert from "node:assert/strict";
for (const port of [3101, 5180]) {
  const response = await fetch(`http://127.0.0.1:${port}/api/health`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.data.application, "fincheck");
  const state = await fetch(`http://127.0.0.1:${port}/api/state`);
  const json = await state.json();
  assert.equal(state.status, 401);
  assert.equal(json.error.code, "UNAUTHORIZED");
  console.log(`${port}: healthy, authentication error is valid JSON`);
}
const proxy = await fetch("http://127.0.0.1:5190/api/state");
const body = await proxy.text();
console.log({
  missingBackendStatus: proxy.status,
  contentType: proxy.headers.get("content-type"),
  body,
});
assert.equal(proxy.status, 502);
assert.equal(JSON.parse(body).error.code, "BACKEND_UNAVAILABLE");
