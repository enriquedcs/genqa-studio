import { AgentDefinition } from "./agent";
import { automationEngineer } from "./agents/automation-engineer";
import { bugReporter } from "./agents/bug-reporter";
import { peerReviewer } from "./agents/peer-reviewer";
import { requirementsAnalyst } from "./agents/requirements-analyst";
import { staticTester } from "./agents/static-tester";
import { testArchitect } from "./agents/test-architect";
import { testDesigner } from "./agents/test-designer";
import { testPlanner } from "./agents/test-planner";
import { AgentId } from "./types";

export * from "./types";
export * from "./agent";
export * from "./validate";
export * from "./llm";
export * from "./orchestrator";
export { requirementsAnalyst, riskExposure } from "./agents/requirements-analyst";
export { staticTester, findVagueTerms, VAGUE_TERMS } from "./agents/static-tester";
export { testArchitect } from "./agents/test-architect";
export { testPlanner } from "./agents/test-planner";
export { testDesigner, traceabilityMatrix } from "./agents/test-designer";
export { automationEngineer, lintPlaywrightFile } from "./agents/automation-engineer";
export { peerReviewer, codeReviewFindings } from "./agents/peer-reviewer";
export { bugReporter, extractEvidence } from "./agents/bug-reporter";

/** Every agent of the crew, keyed by id. */
export const AGENTS: Record<AgentId, AgentDefinition<any, any>> = {
  "requirements-analyst": requirementsAnalyst,
  "static-tester": staticTester,
  "test-architect": testArchitect,
  "test-planner": testPlanner,
  "test-designer": testDesigner,
  "automation-engineer": automationEngineer,
  "peer-reviewer": peerReviewer,
  "bug-reporter": bugReporter,
};

export function isAgentId(value: string): value is AgentId {
  return value in AGENTS;
}
export * from "./format";
