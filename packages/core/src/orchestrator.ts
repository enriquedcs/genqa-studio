import { AgentDefinition, AgentRun, RunOptions, runAgent } from "./agent";
import { automationEngineer } from "./agents/automation-engineer";
import { bugReporter } from "./agents/bug-reporter";
import { peerReviewer } from "./agents/peer-reviewer";
import { requirementsAnalyst } from "./agents/requirements-analyst";
import { staticTester } from "./agents/static-tester";
import { testArchitect } from "./agents/test-architect";
import { testDesigner } from "./agents/test-designer";
import { testPlanner } from "./agents/test-planner";
import { LLMProvider } from "./llm/provider";
import {
  AgentId,
  AutomationBundle,
  BugReport,
  FailedRun,
  PeerReview,
  RequirementsAnalysis,
  StaticReview,
  TestArchitecture,
  TestPlan,
  TestSuite,
} from "./types";

export interface PipelineInput {
  requirement: string;
  context?: string;
  techStack?: string;
  baseUrl?: string;
  /** Failed runs from CI. When present, the Bug Reporter files one report per failure. */
  failures?: FailedRun[];
  /** Run only up to this agent (inclusive). */
  stopAfter?: AgentId;
  /**
   * Artifacts a person already approved. Their stages are not run again, so a
   * step-by-step studio can run one stage, wait at the gate, and continue.
   */
  previous?: PipelineArtifacts;
}

export interface PipelineArtifacts {
  analysis?: RequirementsAnalysis;
  staticReview?: StaticReview;
  architecture?: TestArchitecture;
  plan?: TestPlan;
  suite?: TestSuite;
  automation?: AutomationBundle;
  review?: PeerReview;
  bugs?: BugReport[];
}

export type PipelineEvent =
  | { type: "pipeline-started"; stages: AgentId[] }
  | { type: "stage-started"; agentId: AgentId; name: string }
  | { type: "stage-completed"; agentId: AgentId; run: AgentRun<unknown> }
  | { type: "stage-failed"; agentId: AgentId; error: string }
  | { type: "gate-rejected"; agentId: AgentId }
  | { type: "pipeline-finished"; status: "completed" | "failed" | "stopped"; artifacts: PipelineArtifacts };

export interface PipelineOptions extends RunOptions {
  onEvent?: (event: PipelineEvent) => void;
  /**
   * Human-in-the-loop gate. Called after every stage; return false to stop.
   * In the web studio the human reviews afterwards; in CI you can require approval.
   */
  approve?: (agentId: AgentId, run: AgentRun<unknown>) => boolean | Promise<boolean>;
}

/** The order of the testing lifecycle. */
export const STAGES: AgentId[] = [
  "requirements-analyst",
  "static-tester",
  "test-architect",
  "test-planner",
  "test-designer",
  "automation-engineer",
  "peer-reviewer",
  "bug-reporter",
];

export class Orchestrator {
  constructor(private readonly llm: LLMProvider, private readonly options: PipelineOptions = {}) {}

  async run(input: PipelineInput): Promise<{ status: "completed" | "failed" | "stopped"; artifacts: PipelineArtifacts; runs: AgentRun<unknown>[] }> {
    const emit = this.options.onEvent ?? (() => {});
    const artifacts: PipelineArtifacts = {};
    const runs: AgentRun<unknown>[] = [];
    const lastIndex = input.stopAfter ? STAGES.indexOf(input.stopAfter) : STAGES.length - 1;
    const stages = STAGES.slice(0, lastIndex + 1).filter(
      (id) => id !== "bug-reporter" || (input.failures?.length ?? 0) > 0,
    );
    emit({ type: "pipeline-started", stages });

    const step = async <I, O>(agent: AgentDefinition<I, O>, agentInput: I) => {
      emit({ type: "stage-started", agentId: agent.id, name: agent.name });
      try {
        const run = await runAgent(agent, agentInput, this.llm, this.options);
        runs.push(run);
        emit({ type: "stage-completed", agentId: agent.id, run });
        if (this.options.approve && !(await this.options.approve(agent.id, run))) {
          emit({ type: "gate-rejected", agentId: agent.id });
          return { ok: false as const, stopped: true };
        }
        return { ok: true as const, output: run.output };
      } catch (err) {
        emit({ type: "stage-failed", agentId: agent.id, error: (err as Error).message });
        return { ok: false as const, stopped: false };
      }
    };

    const finish = (status: "completed" | "failed" | "stopped") => {
      emit({ type: "pipeline-finished", status, artifacts });
      return { status, artifacts, runs };
    };
    const has = (id: AgentId) => stages.includes(id);
    const fail = (r: { stopped: boolean }) => finish(r.stopped ? "stopped" : "failed");

    const prev = input.previous ?? {};
    // A stage whose artifact was already approved is reused, not run again.
    const reuse = <O>(output: O | undefined) => (output === undefined ? undefined : { ok: true as const, output });

    const analysis = reuse(prev.analysis) ?? (await step(requirementsAnalyst, { requirement: input.requirement, context: input.context }));
    if (!analysis.ok) return fail(analysis);
    const a = analysis.output;
    artifacts.analysis = a;

    if (has("static-tester")) {
      const r = reuse(prev.staticReview) ?? (await step(staticTester, { requirement: input.requirement, analysis: a, context: input.context }));
      if (!r.ok) return fail(r);
      artifacts.staticReview = r.output;
    }
    if (has("test-architect")) {
      const r = reuse(prev.architecture) ?? (await step(testArchitect, { analysis: a, techStack: input.techStack }));
      if (!r.ok) return fail(r);
      artifacts.architecture = r.output;
    }
    if (has("test-planner") && artifacts.architecture) {
      const r =
        reuse(prev.plan) ??
        (await step(testPlanner, {
          analysis: a,
          architecture: artifacts.architecture,
          staticReview: artifacts.staticReview,
          context: input.context,
        }));
      if (!r.ok) return fail(r);
      artifacts.plan = r.output;
    }
    if (has("test-designer") && artifacts.plan) {
      const r = reuse(prev.suite) ?? (await step(testDesigner, { analysis: a, plan: artifacts.plan }));
      if (!r.ok) return fail(r);
      artifacts.suite = r.output;
    }
    if (has("automation-engineer") && artifacts.suite) {
      const r =
        reuse(prev.automation) ??
        (await step(automationEngineer, {
          analysis: a,
          suite: artifacts.suite,
          architecture: artifacts.architecture,
          baseUrl: input.baseUrl,
        }));
      if (!r.ok) return fail(r);
      artifacts.automation = r.output;
    }
    if (has("peer-reviewer") && artifacts.suite) {
      const r =
        reuse(prev.review) ??
        (await step(peerReviewer, {
          analysis: a,
          suite: artifacts.suite,
          plan: artifacts.plan,
          automation: artifacts.automation,
        }));
      if (!r.ok) return fail(r);
      artifacts.review = r.output;
    }
    if (has("bug-reporter") && prev.bugs) {
      artifacts.bugs = prev.bugs;
    } else if (has("bug-reporter")) {
      artifacts.bugs = [];
      for (const failure of input.failures ?? []) {
        const r = await step(bugReporter, { failure, analysis: a, suite: artifacts.suite });
        if (!r.ok) return fail(r);
        artifacts.bugs.push(r.output);
      }
    }
    return finish("completed");
  }
}
