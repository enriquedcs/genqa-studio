import { AgentDefinition, check, section } from "../agent";
import { BugReport, FailedRun, RequirementsAnalysis, TestSuite } from "../types";
import { Checker } from "../validate";

export interface BugInput {
  failure: FailedRun;
  analysis?: RequirementsAnalysis;
  suite?: TestSuite;
}

/** Evidence code can pull out of a log without asking a model. */
export function extractEvidence(failure: FailedRun): string[] {
  const text = `${failure.error}\n${failure.log ?? ""}`;
  const evidence = new Set<string>();
  for (const m of text.matchAll(/\b(?:HTTP\s*)?([45]\d{2})\b(?=[^\d]|$)/g)) evidence.add(`HTTP status ${m[1]}`);
  for (const m of text.matchAll(/(Timeout \d+ms exceeded)/g)) evidence.add(m[1]);
  for (const m of text.matchAll(/(TypeError|ReferenceError|SyntaxError): [^\n]+/g)) evidence.add(m[0].trim());
  for (const m of text.matchAll(/(trace\.zip|screenshot[^\s]*\.png|video[^\s]*\.webm)/g)) evidence.add(`Attachment: ${m[1]}`);
  return [...evidence];
}

export const bugReporter: AgentDefinition<BugInput, BugReport> = {
  id: "bug-reporter",
  name: "Bug Reporter",
  role: "a QA engineer who turns a failing test into a bug report a developer can act on in five minutes",
  description: "Classifies a failure (product, test, environment, flaky) and writes a reproducible bug report.",
  instructions: `Turn the failed run into a bug report.
Rules:
- First classify the failure: product-bug, test-bug (the test is wrong), environment (data, config, network) or flaky.
  Use the evidence; if it is not enough to be sure, say so in the actual result and prefer the less severe class.
- Title: under 100 characters, "[Area] what is wrong when doing what". No blame, no "test failed".
- Steps to reproduce are numbered user actions a developer can follow manually, with the data used.
- Expected comes from the acceptance criteria when they are available; quote the story id.
- Evidence lists concrete facts only: status codes, error messages, attachments.
- Severity reflects user impact; priority reflects urgency for the business.
Return JSON:
{"title": string, "severity": "critical"|"major"|"minor"|"trivial", "priority": "P1"|"P2"|"P3",
 "environment": string, "preconditions": [string], "stepsToReproduce": [string], "expected": string,
 "actual": string, "evidence": [string], "suspectedArea": string,
 "classification": "product-bug"|"test-bug"|"environment"|"flaky", "labels": [string]}`,

  buildPrompt: (input) =>
    [
      section("Failed run", input.failure),
      section("Evidence found by code", extractEvidence(input.failure)),
      input.analysis ? section("Acceptance criteria", input.analysis.userStories) : "",
      input.suite
        ? section(
            "Matching test case",
            input.suite.cases.find((t) => input.failure.testTitle.includes(t.id)) ?? "not found",
          )
        : "",
    ]
      .filter(Boolean)
      .join("\n\n"),

  parse(data) {
    const c = new Checker();
    const root = c.object(data, "bug");
    const result: BugReport = {
      title: c.string(root, "title", "bug"),
      severity: c.oneOf(root, "severity", "bug", ["critical", "major", "minor", "trivial"] as const),
      priority: c.oneOf(root, "priority", "bug", ["P1", "P2", "P3"] as const),
      environment: c.string(root, "environment", "bug"),
      preconditions: c.strings(root, "preconditions", "bug"),
      stepsToReproduce: c.strings(root, "stepsToReproduce", "bug", { min: 2 }),
      expected: c.string(root, "expected", "bug"),
      actual: c.string(root, "actual", "bug"),
      evidence: c.strings(root, "evidence", "bug"),
      suspectedArea: c.string(root, "suspectedArea", "bug"),
      classification: c.oneOf(root, "classification", "bug", ["product-bug", "test-bug", "environment", "flaky"] as const),
      labels: c.strings(root, "labels", "bug"),
    };
    return c.done(result);
  },

  /** Code guarantees the facts it extracted end up in the report. */
  finalize(out, input) {
    const evidence = [...new Set([...out.evidence, ...extractEvidence(input.failure)])];
    return { ...out, evidence };
  },

  check(out) {
    return [
      check("title-length", out.title.length <= 100, `Title is ${out.title.length} characters (max 100)`),
      check("no-test-failed-title", !/test (failed|is failing)/i.test(out.title), "Title describes the problem, not the test", "warning"),
      check("expected-differs", out.expected.trim() !== out.actual.trim(), "Expected and actual results differ"),
      check("has-evidence", out.evidence.length > 0, "The report includes evidence"),
    ];
  },
};
