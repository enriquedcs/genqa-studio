import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MockProvider, Orchestrator } from "../src/index";
import { buildOnePagePlan, toMarkdown } from "../src/export/one-page-plan";

describe("one-page plan export", () => {
  it("combines the approved plan with the base and keeps every open question", async () => {
    const { artifacts } = await new Orchestrator(new MockProvider()).run({
      requirement: "Registered users log in. The login should be fast and user-friendly.",
      stopAfter: "test-planner",
    });
    const doc = buildOnePagePlan(
      { project: "Login", release: "2.4", startDate: "2027-01-11", endDate: "2027-01-22", testLead: "Ana López", whatWeWillTest: "Lockout and sessions first" },
      { analysis: artifacts.analysis!, plan: artifacts.plan!, architecture: artifacts.architecture, staticReview: artifacts.staticReview },
    );
    assert.equal(doc.risks.length, 4);
    assert.equal(doc.risks[0].exposure, 6);
    // The code-added static finding is not lost.
    assert.ok(doc.openQuestions.some((q) => q.startsWith("ST-C01")));
    const md = toMarkdown(doc);
    assert.match(md, /^# Test plan: Login/);
    assert.match(md, /\*\*Testing window:\*\* 2027-01-11 to 2027-01-22/);
    assert.match(md, /## What we will test\nLockout and sessions first/);
    assert.match(md, /Reviewed and approved by \*\*Ana López\*\*/);
  });

  it("sends the test lead's notes to the Test Planner", async () => {
    const provider = new MockProvider();
    await new Orchestrator(provider).run({ requirement: "Feature: Login", stopAfter: "test-planner", context: "Lockout first" });
    const plannerCall = provider.calls.find((c) => c.system.includes("Test Planner"));
    assert.ok(plannerCall?.prompt.includes("Lockout first"));
  });
});
