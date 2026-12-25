import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CachedProvider, MockProvider, ModelRouter, Orchestrator, createProvider, modelEnvKey, modelsFromEnv } from "../src/index";

describe("cost controls", () => {
  it("answers a repeated question from the cache, at no cost", async () => {
    const mock = new MockProvider();
    const cached = new CachedProvider(mock, new Map());
    const req = { agentId: "static-tester", system: "s", prompt: "p", json: true };
    const first = await cached.complete(req);
    const second = await cached.complete(req);
    assert.equal(mock.calls.length, 1);
    assert.equal(second.cached, true);
    assert.deepEqual(second.usage, { inputTokens: 0, outputTokens: 0 });
    assert.equal(second.text, first.text);
  });

  it("re-running a stage reuses the cache: the second run makes no model calls", async () => {
    const mock = new MockProvider();
    const llm = new CachedProvider(mock, new Map());
    await new Orchestrator(llm).run({ requirement: "Feature: Login", stopAfter: "test-planner" });
    const callsAfterFirst = mock.calls.length;
    const again = await new Orchestrator(llm).run({ requirement: "Feature: Login", stopAfter: "test-planner" });
    assert.equal(mock.calls.length, callsAfterFirst);
    assert.ok(again.runs.every((r) => r.cached));
  });

  it("routes a model per agent from GENQA_MODEL_<AGENT>", async () => {
    assert.equal(modelEnvKey("static-tester"), "GENQA_MODEL_STATIC_TESTER");
    const models = modelsFromEnv({ GENQA_MODEL_STATIC_TESTER: "small-model" }, ["static-tester", "test-designer"]);
    const mock = new MockProvider();
    const router = new ModelRouter(mock, models);
    await router.complete({ agentId: "static-tester", system: "s", prompt: "p" });
    await router.complete({ agentId: "test-designer", system: "s", prompt: "p" });
    assert.equal(mock.calls[0].model, "small-model");
    assert.equal(mock.calls[1].model, undefined);
  });

  it("does not wrap the mock, and can turn the cache off", () => {
    assert.equal(createProvider({}).constructor.name, "MockProvider");
    assert.equal(createProvider({ GENQA_PROVIDER: "ollama", GENQA_CACHE: "off" }).constructor.name, "ModelRouter");
    assert.equal(createProvider({ GENQA_PROVIDER: "ollama" }).constructor.name, "CachedProvider");
  });
});
