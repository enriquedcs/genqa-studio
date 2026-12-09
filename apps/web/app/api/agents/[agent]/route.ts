import { NextResponse } from "next/server";
import { AgentFailedError, Orchestrator, bugReporter, createProvider, isAgentId, runAgent } from "@genqa/core";
import type { FailedRun } from "@genqa/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Run one module of the studio.
 * - bug-reporter takes { failure, requirement? }
 * - every other agent takes { requirement } and runs the lifecycle up to itself,
 *   because each artifact is built on the previous ones.
 */
export async function POST(request: Request, { params }: { params: Promise<{ agent: string }> }) {
  const { agent } = await params;
  if (!isAgentId(agent)) {
    return NextResponse.json({ error: `Unknown agent "${agent}"` }, { status: 404 });
  }

  let body: { requirement?: string; failure?: FailedRun };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }

  try {
    const llm = createProvider();

    if (agent === "bug-reporter") {
      if (!body.failure?.testTitle || !body.failure?.error) {
        return NextResponse.json({ error: "failure.testTitle and failure.error are required" }, { status: 400 });
      }
      const run = await runAgent(bugReporter, { failure: body.failure }, llm);
      return NextResponse.json({ provider: llm.name, runs: [run] });
    }

    if (!body.requirement?.trim()) {
      return NextResponse.json({ error: "requirement is required" }, { status: 400 });
    }
    const result = await new Orchestrator(llm).run({ requirement: body.requirement, stopAfter: agent });
    if (result.status !== "completed") {
      return NextResponse.json({ error: `Pipeline ${result.status}`, runs: result.runs }, { status: 502 });
    }
    return NextResponse.json({ provider: llm.name, runs: result.runs });
  } catch (err) {
    const status = err instanceof AgentFailedError ? 502 : 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
