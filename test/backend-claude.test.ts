import assert from "node:assert/strict";
import { test } from "node:test";

import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";

import { collectRun } from "../src/backends/claude.js";

async function* messages(...items: object[]): AsyncGenerator<SDKMessage> {
  for (const item of items) yield item as SDKMessage;
}

const init = { type: "system", subtype: "init", session_id: "session-1" };

test("a successful result completes the run", async () => {
  // Act
  const run = await collectRun(
    messages(init, { type: "result", subtype: "success", is_error: false, result: "done" }),
    false,
  );

  // Assert
  assert.deepEqual(run, { result: "done", sessionId: "session-1" });
});

test("an empty successful result still completes the run", async () => {
  // Act
  const run = await collectRun(
    messages(init, { type: "result", subtype: "success", is_error: false, result: "" }),
    false,
  );

  // Assert
  assert.equal(run.result, "");
});

// Each of these ends the iteration normally. Accepting one would mark the
// mention handled although nobody answered it.
for (const [name, items] of [
  ["no result message", [init]],
  [
    "a success result that carries an API error",
    [init, { type: "result", subtype: "success", is_error: true, result: "API Error: 400" }],
  ],
  ["an error result", [init, { type: "result", subtype: "error_max_turns", is_error: true }]],
] as const) {
  test(`${name} fails the run and keeps its session`, async () => {
    // Act
    const error = await collectRun(messages(...items), true).then(
      () => null,
      (thrown) => thrown,
    );

    // Assert
    assert.ok(error, "the run must reject");
    assert.equal(error.sessionId, "session-1");
    assert.notEqual(error.sessionUnusable, true);
  });
}

test("a resume that ends without any message keeps the stored session", async () => {
  // Act
  const error = await collectRun(messages(), true).then(
    () => null,
    (thrown) => thrown,
  );

  // Assert
  assert.ok(error, "the run must reject");
  assert.notEqual(error.sessionUnusable, true);
});
