import { AgentDefinition, check, section } from "../agent";
import { RequirementsAnalysis, StaticFinding, StaticReview } from "../types";
import { Checker } from "../validate";

export interface StaticTestingInput {
  requirement: string;
  analysis: RequirementsAnalysis;
  /** Project context: domain, policies, past incidents. Lets the review find contradictions between documents. */
  context?: string;
}

/**
 * Words that make a requirement impossible to verify. Code finds these;
 * the model is better at contradictions and missing cases.
 */
export const VAGUE_TERMS = [
  "fast",
  "quickly",
  "user-friendly",
  "easy",
  "intuitive",
  "appropriate",
  "adequate",
  "as needed",
  "etc",
  "and so on",
  "some",
  "several",
  "secure",
  "robust",
  "flexible",
  "normally",
  "usually",
] as const;

export function findVagueTerms(text: string): string[] {
  const found = new Set<string>();
  for (const term of VAGUE_TERMS) {
    const pattern = new RegExp(`\\b${term.replace(/[-]/g, "[- ]?")}\\b`, "i");
    if (pattern.test(text)) found.add(term);
  }
  return [...found];
}

export const staticTester: AgentDefinition<StaticTestingInput, StaticReview> = {
  id: "static-tester",
  name: "Static Tester",
  role: "a reviewer who finds defects in requirements before a single line of code exists",
  description: "Reviews requirements for ambiguity, gaps, contradictions and untestable statements (static testing).",
  instructions: `Perform a static review of the requirement and its analysis. You are testing the document, not the product.
Look for:
- ambiguity: words or sentences that two people could read differently,
- missing: cases the requirement forgets (errors, limits, permissions, empty states, concurrency),
- contradiction: two statements that cannot both be true,
- untestable: statements with no observable, measurable outcome.
Also review the analysis: flag behavior it adds that the requirement does not state.
If project context is given, check the requirement against it (policies, other documents).
For every finding give a concrete suggestion that would make it testable.
Score testability from 0 (cannot test) to 100 (every statement is verifiable).
Return JSON:
{"testabilityScore": number, "findings": [{"id": "ST-01", "type": "ambiguity"|"missing"|"contradiction"|"untestable", "reference": string, "issue": string, "suggestion": string}]}`,

  buildPrompt: (input) =>
    [
      section("Original requirement", input.requirement),
      section("Analysis", input.analysis),
      input.context ? section("Project context", input.context) : "",
    ]
      .filter(Boolean)
      .join("\n\n"),

  parse(data) {
    const c = new Checker();
    const root = c.object(data, "review");
    const result: StaticReview = {
      testabilityScore: c.number(root, "testabilityScore", "review", 0, 100),
      findings: c.array(root, "findings", "review").map((f, i) => {
        const p = `findings[${i}]`;
        const o = c.object(f, p);
        return {
          id: c.string(o, "id", p),
          type: c.oneOf(o, "type", p, ["ambiguity", "missing", "contradiction", "untestable"] as const),
          reference: c.string(o, "reference", p),
          issue: c.string(o, "issue", p),
          suggestion: c.string(o, "suggestion", p),
          source: "model" as const,
        };
      }),
    };
    return c.done(result);
  },

  /** Code adds the vague-word findings the model may have skipped. */
  finalize(out, input) {
    const known = out.findings.map((f) => `${f.reference} ${f.issue}`.toLowerCase()).join(" ");
    const extra: StaticFinding[] = findVagueTerms(input.requirement)
      .filter((term) => !known.includes(term))
      .map((term, i) => ({
        id: `ST-C${String(i + 1).padStart(2, "0")}`,
        type: "ambiguity",
        reference: `"${term}"`,
        issue: `The term "${term}" has no measurable meaning.`,
        suggestion: `Replace "${term}" with a number, a limit or an observable result.`,
        source: "code",
      }));
    return { ...out, findings: [...out.findings, ...extra] };
  },

  check(out, input) {
    const missingCriteria = input.analysis.userStories.filter((s) => s.acceptanceCriteria.length === 0);
    return [
      check(
        "stories-have-criteria",
        missingCriteria.length === 0,
        missingCriteria.length === 0
          ? "Every story has acceptance criteria"
          : `Stories without acceptance criteria: ${missingCriteria.map((s) => s.id).join(", ")}`,
      ),
      check(
        "score-matches-findings",
        !(out.testabilityScore > 90 && out.findings.length > 3),
        "Testability score is consistent with the number of findings",
        "warning",
      ),
    ];
  },
};
