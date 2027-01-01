import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MOCK_FIXTURES,
  MockProvider,
  RequirementsAnalysis,
  TestSuite,
  ValidationError,
  extractEvidence,
  extractJson,
  findVagueTerms,
  lintPlaywrightFile,
  requirementsAnalyst,
  runAgent,
  staticTester,
  testArchitect,
  testDesigner,
  peerReviewer,
  bugReporter,
  AgentFailedError,
} from "../src";

const requirement =
  "Users log in with email and password. The login should be fast and user-friendly. After 5 failed attempts the account is locked for 15 minutes.";
const analysis = MOCK_FIXTURES["requirements-analyst"] as RequirementsAnalysis;
const suite = MOCK_FIXTURES["test-designer"] as TestSuite;

describe("extractJson", () => {
  it("reads JSON wrapped in a fenced block and prose", () => {
    assert.deepEqual(extractJson('Sure! ```json\n{"a": {"b": "}"}}\n``` done'), { a: { b: "}" } });
  });
  it("rejects text without JSON", () => {
    assert.throws(() => extractJson("no json here"), ValidationError);
  });
});

describe("Requirements Analyst", () => {
  it("parses the analysis and passes its checks", async () => {
    const run = await runAgent(requirementsAnalyst, { requirement }, new MockProvider());
    assert.equal(run.output.userStories.length, 3);
    assert.ok(run.checks.every((c) => c.passed), JSON.stringify(run.checks));
  });

  it("asks again when the model's answer is invalid, then succeeds", async () => {
    let calls = 0;
    const llm = new MockProvider({
      responses: {
        "requirements-analyst": () => (++calls === 1 ? { feature: "Login" } : analysis),
      },
    });
    const run = await runAgent(requirementsAnalyst, { requirement }, llm);
    assert.equal(run.attempts, 2);
    assert.match(llm.calls[1].prompt, /rejected by validation/);
  });

  it("fails after the maximum attempts", async () => {
    const llm = new MockProvider({ responses: { "requirements-analyst": { feature: "Login" } } });
    await assert.rejects(runAgent(requirementsAnalyst, { requirement }, llm), AgentFailedError);
  });
});

describe("Static Tester", () => {
  it("finds vague terms with code", () => {
    assert.deepEqual(findVagueTerms(requirement).sort(), ["fast", "user-friendly"]);
  });
  it("adds code findings the model did not report", async () => {
    const run = await runAgent(staticTester, { requirement, analysis }, new MockProvider());
    const codeFindings = run.output.findings.filter((f) => f.source === "code");
    assert.deepEqual(codeFindings.map((f) => f.reference), ['"user-friendly"']);
  });
});

describe("Test Architect", () => {
  it("flags layer shares that do not add up to 100", async () => {
    const bad = structuredClone(MOCK_FIXTURES["test-architect"]) as any;
    bad.layers[0].share = 10;
    const run = await runAgent(testArchitect, { analysis }, new MockProvider({ responses: { "test-architect": bad } }));
    const shares = run.checks.find((c) => c.id === "shares-add-up")!;
    assert.equal(shares.passed, false);
  });
});

describe("Test Designer", () => {
  it("traces every case to existing stories and covers high risks", async () => {
    const run = await runAgent(
      testDesigner,
      { analysis, plan: MOCK_FIXTURES["test-planner"] as any },
      new MockProvider(),
    );
    const failed = run.checks.filter((c) => !c.passed);
    assert.deepEqual(failed, []);
  });

  it("catches a reference to a story that does not exist", async () => {
    const bad = structuredClone(suite) as any;
    bad.cases[0].storyRefs = ["US-99"];
    const run = await runAgent(
      testDesigner,
      { analysis, plan: MOCK_FIXTURES["test-planner"] as any },
      new MockProvider({ responses: { "test-designer": bad } }),
    );
    assert.equal(run.checks.find((c) => c.id === "traceability")!.passed, false);
  });
});

describe("Automation quality gates", () => {
  it("rejects hard waits and test.only", () => {
    const checks = lintPlaywrightFile({
      path: "tests/bad.spec.ts",
      content: 'import { test, expect } from "@playwright/test";\ntest.only("x", async ({ page }) => { await page.waitForTimeout(3000); expect(1).toBe(1); });',
    });
    const failed = checks.filter((c) => !c.passed).map((c) => c.id);
    assert.ok(failed.includes("tests/bad.spec.ts:no-hard-waits"));
    assert.ok(failed.includes("tests/bad.spec.ts:no-only"));
  });

  it("accepts the reference login suite", () => {
    const files = (MOCK_FIXTURES["automation-engineer"] as any).files;
    const failed = files.flatMap(lintPlaywrightFile).filter((c: any) => !c.passed && c.severity === "error");
    assert.deepEqual(failed, []);
  });
});

describe("Peer Reviewer", () => {
  it("lets code overrule an 'approve' when a blocker exists", async () => {
    const automation = {
      framework: "playwright",
      language: "typescript",
      files: [{ path: "tests/x.spec.ts", content: 'import { test, expect } from "@playwright/test";\ntest("TC-01", async ({ page }) => { await page.waitForTimeout(500); await expect(page.getByRole("button")).toBeVisible(); });' }],
      coveredCases: ["TC-01"],
      notes: [],
    } as const;
    const run = await runAgent(peerReviewer, { analysis, suite, automation: automation as any }, new MockProvider());
    assert.equal(run.output.verdict, "request-changes");
    assert.ok(run.output.findings.some((f) => f.source === "code" && f.severity === "blocker"));
  });
});

describe("Bug Reporter", () => {
  const failure = {
    testTitle: "TC-03 fifth failed attempt locks the account",
    error: "Error: expect(locator).toContainText(expected)\nExpected substring: \"locked for 15 minutes\"\nPOST /auth/login HTTP 401",
    log: "attachments: trace.zip",
  };
  it("extracts evidence from the log with code", () => {
    assert.deepEqual(extractEvidence(failure), ["HTTP status 401", "Attachment: trace.zip"]);
  });
  it("writes a report that includes the code evidence", async () => {
    const run = await runAgent(bugReporter, { failure, analysis, suite }, new MockProvider());
    assert.ok(run.output.evidence.includes("HTTP status 401"));
    assert.ok(run.checks.every((c) => c.passed));
  });
});

describe("static tester context", () => {
  it("sends project context to the model when given", async () => {
    const { MockProvider, runAgent, staticTester, MOCK_FIXTURES } = await import("../src/index");
    const provider = new MockProvider();
    await runAgent(staticTester, {
      requirement: "Feature: Login",
      analysis: MOCK_FIXTURES["requirements-analyst"] as any,
      context: "Sessions expire after 8 hours of inactivity.",
    }, provider);
    const prompt = provider.calls[0].prompt;
    if (!prompt.includes("Project context") || !prompt.includes("8 hours")) throw new Error("context missing from prompt");
  });
});

it("asRole never repeats the article", async () => {
  const { asRole } = await import("../src");
  assert.equal(asRole("a registered user"), "As a registered user");
  assert.equal(asRole("registered user"), "As a registered user");
  assert.equal(asRole("As an account owner"), "As an account owner");
  assert.equal(asRole("administrator"), "As an administrator");
});
