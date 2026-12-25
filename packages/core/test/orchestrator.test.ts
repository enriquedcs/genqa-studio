import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MockProvider, Orchestrator, PipelineEvent } from "../src";

const requirement = "Users log in with email and password. After 5 failed attempts the account is locked for 15 minutes.";

describe("Orchestrator", () => {
  it("runs the whole lifecycle and emits events in order", async () => {
    const events: PipelineEvent[] = [];
    const result = await new Orchestrator(new MockProvider(), { onEvent: (e) => events.push(e) }).run({
      requirement,
      failures: [{ testTitle: "TC-03 lock", error: "HTTP 401" }],
    });

    assert.equal(result.status, "completed");
    const completed = events.filter((e) => e.type === "stage-completed").map((e) => (e as any).agentId);
    assert.deepEqual(completed, [
      "requirements-analyst",
      "static-tester",
      "test-architect",
      "test-planner",
      "test-designer",
      "automation-engineer",
      "peer-reviewer",
      "bug-reporter",
    ]);
    assert.equal(result.artifacts.bugs?.length, 1);
    assert.equal(events.at(-1)?.type, "pipeline-finished");
  });

  it("skips the Bug Reporter when there are no failures", async () => {
    const result = await new Orchestrator(new MockProvider()).run({ requirement });
    assert.equal(result.artifacts.bugs, undefined);
    assert.equal(result.runs.length, 7);
  });

  it("stops at a human gate", async () => {
    const result = await new Orchestrator(new MockProvider(), {
      approve: (agentId) => agentId !== "test-planner",
    }).run({ requirement });
    assert.equal(result.status, "stopped");
    assert.equal(result.artifacts.suite, undefined);
  });

  it("can stop after a given stage", async () => {
    const result = await new Orchestrator(new MockProvider()).run({ requirement, stopAfter: "static-tester" });
    assert.equal(result.runs.length, 2);
    assert.ok(result.artifacts.staticReview);
  });

  it("reports a failed stage", async () => {
    const result = await new Orchestrator(
      new MockProvider({ responses: { "test-architect": "I cannot help with that" } }),
    ).run({ requirement });
    assert.equal(result.status, "failed");
    assert.ok(result.artifacts.staticReview);
    assert.equal(result.artifacts.architecture, undefined);
  });

  it("continues from approved artifacts without running them again", async () => {
    const first = await new Orchestrator(new MockProvider()).run({ requirement, stopAfter: "requirements-analyst" });
    const events: PipelineEvent[] = [];
    const second = await new Orchestrator(new MockProvider(), { onEvent: (e) => events.push(e) }).run({
      requirement,
      stopAfter: "static-tester",
      previous: first.artifacts,
    });
    const started = events.filter((e) => e.type === "stage-started").map((e) => (e as any).agentId);
    assert.deepEqual(started, ["static-tester"]);
    assert.equal(second.runs.length, 1);
    assert.deepEqual(second.artifacts.analysis, first.artifacts.analysis);
    assert.ok(second.artifacts.staticReview);
  });
});
