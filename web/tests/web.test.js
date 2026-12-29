import { test } from "node:test";
import assert from "node:assert/strict";
import { createApi } from "../src/api.js";
import { parseResults, passRate } from "../src/results.js";

const reply = (status, body) => async () => ({ ok: status < 300, status, json: async () => body });

test("sample mode is marked and read-only", async () => {
  const api = createApi({});
  assert.equal(api.live, false);
  await assert.rejects(api.createRun({}), /read-only/);
  await assert.rejects(api.getRun("nope"), /Not found/);
});

test("sample data is internally consistent", async () => {
  const api = createApi({});
  for (const run of (await api.listRuns()).items) {
    const { total, pass, fail, error } = run.summary;
    assert.equal(total, pass + fail + error);
  }
});

test("live mode sends the documented request", async () => {
  const calls = [];
  const api = createApi({ apiBaseUrl: "/v1/" }, async (url, options) => {
    calls.push([url, options]);
    return reply(200, {})();
  });
  await api.updateGuardrail("a/b", { enabled: false });
  const [url, options] = calls[0];
  assert.equal(url, "/v1/guardrails/a%2Fb");
  assert.equal(options.method, "PATCH");
  assert.equal(options.headers["X-Klyntra-Request"], "1");
});

test("live errors are shown, never replaced by sample data", async () => {
  const failing = createApi({ apiBaseUrl: "/v1" }, reply(500, { error: { message: "boom" } }));
  await assert.rejects(failing.listRuns(), /boom/);
  const offline = createApi({ apiBaseUrl: "/v1" }, async () => { throw new TypeError(); });
  await assert.rejects(offline.listRuns(), /Cannot reach/);
});

test("results files are checked", () => {
  const row = JSON.stringify({ id: "a", status: "pass", failures: [] });
  const head = (total) => JSON.stringify({ run: { summary: { total } } });
  assert.equal(parseResults(`${head(1)}\n${row}\n`).summary.pass, 1);
  assert.throws(() => parseResults(`${head(2)}\n${row}`), /incomplete/);
  assert.throws(() => parseResults("nope"), /Line 1/);
  assert.throws(() => parseResults(`${head(1)}\n{"id":"a","status":"other","failures":[]}`), /malformed/);
});

test("pass rate never rounds up to 100", () => {
  assert.equal(passRate({ pass: 999, total: 1000 }), 99);
  assert.equal(passRate({ pass: 0, total: 0 }), null);
});
