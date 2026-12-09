import { AgentDefinition, check, section } from "../agent";
import { Level, RequirementsAnalysis } from "../types";
import { Checker } from "../validate";

export interface RequirementsInput {
  /** Raw requirement: a ticket, a PRD paragraph, a user story, meeting notes. */
  requirement: string;
  /** Optional product or domain context. */
  context?: string;
}

export const requirementsAnalyst: AgentDefinition<RequirementsInput, RequirementsAnalysis> = {
  id: "requirements-analyst",
  name: "Requirements Analyst",
  role: "a senior QA analyst who turns raw requirements into testable user stories and a risk map",
  description: "Turns raw requirements into user stories, Given/When/Then acceptance criteria, business rules and risks.",
  instructions: `Analyze the requirement the way a senior tester would before any test is written.
Rules:
- Write user stories with ids US-01, US-02... Each story has at least two acceptance criteria in Given/When/Then form.
- Extract explicit business rules (limits, formats, permissions) as short sentences.
- Identify product risks with ids R-01, R-02... Rate likelihood and impact from 1 (low) to 3 (high).
- Do not invent behavior. When the requirement does not say something you need, add it to openQuestions.
Return JSON with this shape:
{"feature": string, "summary": string,
 "userStories": [{"id": "US-01", "asA": string, "iWant": string, "soThat": string, "acceptanceCriteria": [string]}],
 "businessRules": [string],
 "risks": [{"id": "R-01", "description": string, "likelihood": 1|2|3, "impact": 1|2|3}],
 "openQuestions": [string]}`,

  buildPrompt: (input) =>
    [section("Requirement", input.requirement), input.context ? section("Context", input.context) : ""]
      .filter(Boolean)
      .join("\n\n"),

  parse(data) {
    const c = new Checker();
    const root = c.object(data, "analysis");
    const result: RequirementsAnalysis = {
      feature: c.string(root, "feature", "analysis"),
      summary: c.string(root, "summary", "analysis"),
      userStories: c.array(root, "userStories", "analysis", { min: 1 }).map((s, i) => {
        const p = `userStories[${i}]`;
        const o = c.object(s, p);
        return {
          id: c.string(o, "id", p),
          asA: c.string(o, "asA", p),
          iWant: c.string(o, "iWant", p),
          soThat: c.string(o, "soThat", p),
          acceptanceCriteria: c.strings(o, "acceptanceCriteria", p, { min: 1 }),
        };
      }),
      businessRules: c.strings(root, "businessRules", "analysis"),
      risks: c.array(root, "risks", "analysis", { min: 1 }).map((r, i) => {
        const p = `risks[${i}]`;
        const o = c.object(r, p);
        return {
          id: c.string(o, "id", p),
          description: c.string(o, "description", p),
          likelihood: c.number(o, "likelihood", p, 1, 3) as Level,
          impact: c.number(o, "impact", p, 1, 3) as Level,
        };
      }),
      openQuestions: c.strings(root, "openQuestions", "analysis"),
    };
    return c.done(result);
  },

  check(out) {
    const ids = out.userStories.map((s) => s.id);
    const gwt = /\bgiven\b[\s\S]*\bwhen\b[\s\S]*\bthen\b/i;
    const notGwt = out.userStories.flatMap((s) =>
      s.acceptanceCriteria.filter((ac) => !gwt.test(ac)).map(() => s.id),
    );
    return [
      check("unique-story-ids", new Set(ids).size === ids.length, "User story ids are unique"),
      check(
        "gherkin-criteria",
        notGwt.length === 0,
        notGwt.length === 0
          ? "Every acceptance criterion uses Given/When/Then"
          : `Criteria without Given/When/Then in: ${[...new Set(notGwt)].join(", ")}`,
        "warning",
      ),
      check(
        "two-criteria-per-story",
        out.userStories.every((s) => s.acceptanceCriteria.length >= 2),
        "Every story has at least two acceptance criteria",
        "warning",
      ),
    ];
  },
};

/** Risk exposure = likelihood × impact (1..9). Used by the planner and the designer. */
export function riskExposure(r: { likelihood: number; impact: number }): number {
  return r.likelihood * r.impact;
}
