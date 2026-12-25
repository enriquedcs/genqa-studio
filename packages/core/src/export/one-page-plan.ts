/**
 * One-page test plan: the approved plan plus the base only a person can give
 * (project, release, dates, who approves), ready to export.
 *
 * Pure functions with no dependencies, so the web app can use them in the
 * browser. Word and PDF are rendered by the web app from the same document.
 */
import type { Priority, RequirementsAnalysis, StaticReview, TestArchitecture, TestPlan } from "../types";

/** What the test lead fills in before exporting. */
export interface PlanBase {
  project: string;
  release?: string;
  startDate?: string;
  endDate?: string;
  testLead: string;
  testLeadRole?: string;
  /** What we will test: fed to the Test Planner and printed in the plan. */
  whatWeWillTest?: string;
  notes?: string;
}

export interface PlanSources {
  analysis: RequirementsAnalysis;
  plan: TestPlan;
  architecture?: TestArchitecture;
  staticReview?: StaticReview;
}

export interface OnePagePlan {
  title: string;
  meta: { label: string; value: string }[];
  objective: string;
  whatWeWillTest?: string;
  inScope: string[];
  outOfScope: string[];
  approach: string;
  layers: string[];
  risks: { id: string; description: string; exposure: number; priority: Priority; rationale: string }[];
  entryCriteria: string[];
  exitCriteria: string[];
  openQuestions: string[];
  deliverables: string[];
  roles: { role: string; responsibility: string }[];
  notes?: string;
  approval: { name: string; role: string };
}

const clean = (s?: string) => (s ?? "").trim();

export function buildOnePagePlan(base: PlanBase, src: PlanSources): OnePagePlan {
  const { analysis, plan, architecture, staticReview } = src;
  const dates = [clean(base.startDate), clean(base.endDate)].filter(Boolean).join(" to ");
  const meta = [
    { label: "Project", value: clean(base.project) },
    { label: "Release", value: clean(base.release) },
    { label: "Testing window", value: dates },
    { label: "Test lead", value: clean(base.testLead) },
  ].filter((m) => m.value);

  const risks = plan.riskPriorities.map((p) => {
    const r = analysis.risks.find((x) => x.id === p.riskId);
    return {
      id: p.riskId,
      description: r?.description ?? "(risk not found in the analysis)",
      exposure: r ? r.likelihood * r.impact : 0,
      priority: p.priority,
      rationale: p.rationale,
    };
  });

  // Open questions from the analysis plus every static finding, so none gets lost between agents.
  const openQuestions = [
    ...analysis.openQuestions,
    ...(staticReview?.findings ?? []).map((f) => `${f.id} (${f.type}) ${f.reference}: ${f.issue}`),
  ];

  return {
    title: `Test plan: ${clean(base.project) || analysis.feature}`,
    meta,
    objective: plan.objective,
    whatWeWillTest: clean(base.whatWeWillTest) || undefined,
    inScope: plan.inScope,
    outOfScope: plan.outOfScope,
    approach: plan.approach,
    layers: (architecture?.layers ?? []).map((l) => `${l.name} ${l.share}%: ${l.purpose}`),
    risks,
    entryCriteria: plan.entryCriteria,
    exitCriteria: plan.exitCriteria,
    openQuestions,
    deliverables: plan.deliverables,
    roles: plan.roles,
    notes: clean(base.notes) || undefined,
    approval: { name: clean(base.testLead), role: clean(base.testLeadRole) || "Test lead" },
  };
}

const list = (items: string[]) => items.map((i) => `- ${i}`).join("\n");
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

export function toMarkdown(p: OnePagePlan): string {
  const out: string[] = [`# ${p.title}`, ""];
  if (p.meta.length) out.push(p.meta.map((m) => `**${m.label}:** ${m.value}`).join(" · "), "");
  out.push("## Objective", p.objective, "");
  if (p.whatWeWillTest) out.push("## What we will test", p.whatWeWillTest, "");
  out.push("## Scope", "**In scope**", list(p.inScope), "", "**Out of scope**", list(p.outOfScope), "");
  out.push("## Approach", p.approach, "");
  if (p.layers.length) out.push(list(p.layers), "");
  out.push(
    "## Risks and priorities",
    "| Risk | Description | Exposure | Priority | Why |",
    "|---|---|---|---|---|",
    ...p.risks.map((r) => `| ${r.id} | ${cell(r.description)} | ${r.exposure} | ${r.priority} | ${cell(r.rationale)} |`),
    "",
  );
  out.push("## Entry criteria", list(p.entryCriteria), "", "## Exit criteria", list(p.exitCriteria), "");
  if (p.openQuestions.length) out.push("## Open questions (answer before testing starts)", list(p.openQuestions), "");
  out.push("## Deliverables", list(p.deliverables), "");
  out.push("## Roles", ...p.roles.map((r) => `- **${r.role}:** ${r.responsibility}`), "");
  if (p.notes) out.push("## Notes and assumptions", p.notes, "");
  out.push(
    "## Approval",
    `Reviewed and approved by **${p.approval.name || "________________"}** (${p.approval.role}).`,
    "",
    "Date: ________________ Signature: ________________",
    "",
    "_Drafted with GenQA Studio: AI drafts, code verifies, you sign off._",
    "",
  );
  return out.join("\n");
}
