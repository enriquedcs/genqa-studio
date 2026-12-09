import { AgentDefinition, check, section } from "../agent";
import { DesignTechnique, RequirementsAnalysis, TestPlan, TestSuite } from "../types";
import { Checker } from "../validate";
import { riskExposure } from "./requirements-analyst";

export interface DesignInput {
  analysis: RequirementsAnalysis;
  plan: TestPlan;
}

const TECHNIQUES: readonly DesignTechnique[] = [
  "equivalence-partitioning",
  "boundary-value",
  "decision-table",
  "state-transition",
  "use-case",
  "error-guessing",
];

export const testDesigner: AgentDefinition<DesignInput, TestSuite> = {
  id: "test-designer",
  name: "Test Designer",
  role: "a test designer who applies black-box design techniques instead of guessing test cases",
  description: "Generates test cases with named design techniques, traceable to stories and risks.",
  instructions: `Design test cases for the feature using classic black-box techniques: ${TECHNIQUES.join(", ")}.
Rules:
- Name the technique that produced each case. Use boundary-value wherever the rules mention limits.
- Each case has ids TC-01, TC-02..., a priority taken from the plan's risk priorities, and type positive, negative or edge.
- Each case traces to at least one story (storyRefs) and to the risks it covers (riskRefs). Use only ids that exist.
- Steps are concrete actions with an observable expected result. Put concrete values in testData.
- Mark automate=true for stable, repeatable, high-value cases; leave exploratory or visual judgement cases manual.
Return JSON:
{"cases": [{"id": "TC-01", "title": string, "technique": string, "priority": "P1"|"P2"|"P3",
  "type": "positive"|"negative"|"edge", "preconditions": [string],
  "steps": [{"action": string, "expected": string}], "testData": {"key": "value"},
  "storyRefs": ["US-01"], "riskRefs": ["R-01"], "automate": boolean}]}`,

  buildPrompt: (input) =>
    [section("Feature analysis", input.analysis), section("Test plan", input.plan)].join("\n\n"),

  parse(data) {
    const c = new Checker();
    const root = c.object(data, "suite");
    const result: TestSuite = {
      cases: c.array(root, "cases", "suite", { min: 1 }).map((t, i) => {
        const p = `cases[${i}]`;
        const o = c.object(t, p);
        const testData = c.object(o.testData ?? {}, `${p}.testData`);
        return {
          id: c.string(o, "id", p),
          title: c.string(o, "title", p),
          technique: c.oneOf(o, "technique", p, TECHNIQUES),
          priority: c.oneOf(o, "priority", p, ["P1", "P2", "P3"] as const),
          type: c.oneOf(o, "type", p, ["positive", "negative", "edge"] as const),
          preconditions: c.strings(o, "preconditions", p),
          steps: c.array(o, "steps", p, { min: 1 }).map((s, j) => {
            const sp = `${p}.steps[${j}]`;
            const so = c.object(s, sp);
            return { action: c.string(so, "action", sp), expected: c.string(so, "expected", sp) };
          }),
          testData: Object.fromEntries(Object.entries(testData).map(([k, v]) => [k, String(v)])),
          storyRefs: c.strings(o, "storyRefs", p, { min: 1 }),
          riskRefs: c.strings(o, "riskRefs", p),
          automate: c.boolean(o, "automate", p),
        };
      }),
    };
    return c.done(result);
  },

  check(out, input) {
    const storyIds = new Set(input.analysis.userStories.map((s) => s.id));
    const riskIds = new Set(input.analysis.risks.map((r) => r.id));
    const caseIds = out.cases.map((t) => t.id);

    const badRefs = out.cases.filter(
      (t) => t.storyRefs.some((r) => !storyIds.has(r)) || t.riskRefs.some((r) => !riskIds.has(r)),
    );
    const coveredStories = new Set(out.cases.flatMap((t) => t.storyRefs));
    const uncoveredStories = [...storyIds].filter((id) => !coveredStories.has(id));
    const coveredRisks = new Set(out.cases.flatMap((t) => t.riskRefs));
    const uncoveredHighRisks = input.analysis.risks
      .filter((r) => riskExposure(r) >= 6 && !coveredRisks.has(r.id))
      .map((r) => r.id);

    return [
      check("unique-case-ids", new Set(caseIds).size === caseIds.length, "Test case ids are unique"),
      check(
        "traceability",
        badRefs.length === 0,
        badRefs.length === 0
          ? "Every reference points to an existing story or risk"
          : `Unknown story/risk references in: ${badRefs.map((t) => t.id).join(", ")}`,
      ),
      check(
        "story-coverage",
        uncoveredStories.length === 0,
        uncoveredStories.length === 0
          ? "Every user story has at least one test case"
          : `Stories without test cases: ${uncoveredStories.join(", ")}`,
      ),
      check(
        "high-risk-coverage",
        uncoveredHighRisks.length === 0,
        uncoveredHighRisks.length === 0
          ? "Every high-exposure risk is covered"
          : `High-exposure risks without test cases: ${uncoveredHighRisks.join(", ")}`,
      ),
      check("has-negative", out.cases.some((t) => t.type === "negative"), "The suite includes negative tests", "warning"),
      check(
        "technique-mix",
        new Set(out.cases.map((t) => t.technique)).size >= 2,
        "The suite uses at least two design techniques",
        "warning",
      ),
    ];
  },
};

/** Coverage summary used by the UI's traceability matrix. */
export function traceabilityMatrix(analysis: RequirementsAnalysis, suite: TestSuite) {
  return analysis.userStories.map((story) => ({
    storyId: story.id,
    title: story.iWant,
    cases: suite.cases.filter((t) => t.storyRefs.includes(story.id)).map((t) => t.id),
  }));
}
