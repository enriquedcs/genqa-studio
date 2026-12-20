import { AgentDefinition, check, section } from "../agent";
import { RequirementsAnalysis, StaticReview, TestArchitecture, TestPlan } from "../types";
import { Checker } from "../validate";
import { riskExposure } from "./requirements-analyst";

export interface PlanInput {
  analysis: RequirementsAnalysis;
  architecture: TestArchitecture;
  staticReview?: StaticReview;
  /** The test lead's notes on what will be tested: scope, priorities, constraints. */
  context?: string;
}

export const testPlanner: AgentDefinition<PlanInput, TestPlan> = {
  id: "test-planner",
  name: "Test Planner",
  role: "a test lead who writes a risk-based test plan the team can actually follow",
  description: "Writes a risk-based test plan: scope, approach, priorities, entry and exit criteria, deliverables, roles.",
  instructions: `Write a concise, risk-based test plan (inspired by ISO/IEC/IEEE 29119-3, without the bureaucracy).
Rules:
- Every risk from the analysis appears in riskPriorities with P1 (test first, deepest), P2 or P3, and one sentence of rationale.
  Risk exposure = likelihood x impact. Exposure 6-9 is P1, 3-4 is P2, 1-2 is P3 unless you justify otherwise.
- The approach follows the test architecture's layers.
- Open static-testing findings belong in entryCriteria (they must be answered before testing starts).
- Exit criteria are measurable (pass rates, open defects by severity, coverage of P1 risks).
- Roles include the human test lead who approves the agents' work.
- If the test lead gives notes on what will be tested, follow them for scope and approach; never contradict them silently.
- Do not decide open questions. Keep them out of inScope and outOfScope, and say they are pending.
Return JSON:
{"objective": string, "inScope": [string], "outOfScope": [string], "approach": string,
 "riskPriorities": [{"riskId": "R-01", "priority": "P1"|"P2"|"P3", "rationale": string}],
 "entryCriteria": [string], "exitCriteria": [string], "deliverables": [string],
 "roles": [{"role": string, "responsibility": string}]}`,

  buildPrompt: (input) =>
    [
      section("Feature analysis", input.analysis),
      section("Test architecture", input.architecture),
      input.staticReview ? section("Static review findings", input.staticReview) : "",
      input.context ? section("Test lead's notes on what we will test", input.context) : "",
    ]
      .filter(Boolean)
      .join("\n\n"),

  parse(data) {
    const c = new Checker();
    const root = c.object(data, "plan");
    const result: TestPlan = {
      objective: c.string(root, "objective", "plan"),
      inScope: c.strings(root, "inScope", "plan", { min: 1 }),
      outOfScope: c.strings(root, "outOfScope", "plan"),
      approach: c.string(root, "approach", "plan"),
      riskPriorities: c.array(root, "riskPriorities", "plan", { min: 1 }).map((r, i) => {
        const p = `riskPriorities[${i}]`;
        const o = c.object(r, p);
        return {
          riskId: c.string(o, "riskId", p),
          priority: c.oneOf(o, "priority", p, ["P1", "P2", "P3"] as const),
          rationale: c.string(o, "rationale", p),
        };
      }),
      entryCriteria: c.strings(root, "entryCriteria", "plan", { min: 1 }),
      exitCriteria: c.strings(root, "exitCriteria", "plan", { min: 1 }),
      deliverables: c.strings(root, "deliverables", "plan", { min: 1 }),
      roles: c.array(root, "roles", "plan", { min: 1 }).map((r, i) => {
        const p = `roles[${i}]`;
        const o = c.object(r, p);
        return { role: c.string(o, "role", p), responsibility: c.string(o, "responsibility", p) };
      }),
    };
    return c.done(result);
  },

  check(out, input) {
    const planned = new Set(out.riskPriorities.map((r) => r.riskId));
    const missing = input.analysis.risks.filter((r) => !planned.has(r.id)).map((r) => r.id);
    const underPrioritized = input.analysis.risks
      .filter((r) => riskExposure(r) >= 6)
      .filter((r) => out.riskPriorities.find((p) => p.riskId === r.id)?.priority !== "P1")
      .map((r) => r.id);
    const measurable = out.exitCriteria.filter((e) => /\d/.test(e));
    return [
      check(
        "all-risks-planned",
        missing.length === 0,
        missing.length === 0 ? "Every risk has a priority" : `Risks missing from the plan: ${missing.join(", ")}`,
      ),
      check(
        "high-risks-are-p1",
        underPrioritized.length === 0,
        underPrioritized.length === 0
          ? "High-exposure risks are P1"
          : `High-exposure risks not marked P1: ${underPrioritized.join(", ")}`,
        "warning",
      ),
      check(
        "measurable-exit",
        measurable.length > 0,
        `${measurable.length} of ${out.exitCriteria.length} exit criteria are measurable`,
        "warning",
      ),
      check(
        "human-in-the-loop",
        out.roles.some((r) => /lead|human|reviewer|owner/i.test(r.role)),
        "A human role approves the work",
      ),
    ];
  },
};
