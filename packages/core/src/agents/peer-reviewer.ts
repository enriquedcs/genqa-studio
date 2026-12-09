import { AgentDefinition, check, section } from "../agent";
import { AutomationBundle, PeerReview, RequirementsAnalysis, ReviewFinding, TestPlan, TestSuite } from "../types";
import { Checker } from "../validate";
import { lintPlaywrightFile } from "./automation-engineer";

export interface ReviewInput {
  analysis: RequirementsAnalysis;
  suite: TestSuite;
  plan?: TestPlan;
  automation?: AutomationBundle;
}

/** Facts code can establish before the model gives its opinion. */
export function codeReviewFindings(input: ReviewInput): ReviewFinding[] {
  const findings: ReviewFinding[] = [];
  const titles = new Map<string, string>();
  for (const t of input.suite.cases) {
    const key = t.title.trim().toLowerCase();
    if (titles.has(key)) {
      findings.push({
        target: t.id,
        severity: "minor",
        issue: `Duplicate title of ${titles.get(key)}.`,
        fix: "Merge the cases or make the titles describe what differs.",
        source: "code",
      });
    } else titles.set(key, t.id);

    const vague = t.steps.filter((s) => /\b(works|correct(ly)?|properly|as expected|fine)\b/i.test(s.expected));
    if (vague.length > 0) {
      findings.push({
        target: t.id,
        severity: "major",
        issue: `Expected result is not observable: "${vague[0].expected}".`,
        fix: "State what the user sees or what the system returns (text, URL, status code, value).",
        source: "code",
      });
    }
  }
  for (const file of input.automation?.files ?? []) {
    for (const c of lintPlaywrightFile(file).filter((c) => !c.passed)) {
      findings.push({
        target: file.path,
        severity: c.severity === "error" ? "blocker" : "minor",
        issue: c.message,
        fix: "Fix the quality gate before merging the test.",
        source: "code",
      });
    }
  }
  return findings;
}

export const peerReviewer: AgentDefinition<ReviewInput, PeerReview> = {
  id: "peer-reviewer",
  name: "Peer Reviewer",
  role: "a senior QA reviewer who reviews the crew's test cases and code like a pull request, before a human signs off",
  description: "Reviews test cases and automation for coverage gaps, weak oracles, duplication and maintainability.",
  instructions: `Review the test design and the automation the way a senior tester reviews a colleague's pull request.
Look for: missing coverage of stories or risks, weak or vague expected results, wrong priorities, duplicated cases,
tests that would be flaky, assertions that do not prove the requirement, and code that will be hard to maintain.
Severity: blocker (must fix before merge), major (should fix), minor (nice to have).
Verdict is "request-changes" when there is any blocker, otherwise "approve".
Return JSON:
{"verdict": "approve"|"request-changes", "summary": string,
 "findings": [{"target": string, "severity": "blocker"|"major"|"minor", "issue": string, "fix": string}]}`,

  buildPrompt: (input) =>
    [
      section("Feature analysis", input.analysis),
      input.plan ? section("Risk priorities", input.plan.riskPriorities) : "",
      section("Test cases", input.suite),
      input.automation ? section("Automation", input.automation) : "",
    ]
      .filter(Boolean)
      .join("\n\n"),

  parse(data) {
    const c = new Checker();
    const root = c.object(data, "review");
    const result: PeerReview = {
      verdict: c.oneOf(root, "verdict", "review", ["approve", "request-changes"] as const),
      summary: c.string(root, "summary", "review"),
      findings: c.array(root, "findings", "review").map((f, i) => {
        const p = `findings[${i}]`;
        const o = c.object(f, p);
        return {
          target: c.string(o, "target", p),
          severity: c.oneOf(o, "severity", p, ["blocker", "major", "minor"] as const),
          issue: c.string(o, "issue", p),
          fix: c.string(o, "fix", p),
          source: "model" as const,
        };
      }),
    };
    return c.done(result);
  },

  /** Code findings are merged in, and code — not the model — has the last word on the verdict. */
  finalize(out, input) {
    const findings = [...out.findings, ...codeReviewFindings(input)];
    const verdict = findings.some((f) => f.severity === "blocker") ? "request-changes" : out.verdict;
    return { ...out, findings, verdict };
  },

  check(out) {
    return [
      check(
        "verdict-consistent",
        !(out.verdict === "approve" && out.findings.some((f) => f.severity === "blocker")),
        "Verdict is consistent with blocker findings",
      ),
    ];
  },
};
