import { Orchestrator, createProvider } from "@genqa/core";
import type { FailedRun, PipelineEvent } from "@genqa/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Run the whole crew and stream its progress as NDJSON (one event per line),
 * so the studio can show each agent finishing in real time.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    requirement?: string;
    techStack?: string;
    failures?: FailedRun[];
  };
  if (!body.requirement?.trim()) {
    return Response.json({ error: "requirement is required" }, { status: 400 });
  }

  let llm;
  try {
    llm = createProvider();
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: PipelineEvent | { type: "provider"; name: string }) =>
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      send({ type: "provider", name: llm.name });
      try {
        await new Orchestrator(llm, { onEvent: send }).run({
          requirement: body.requirement!,
          techStack: body.techStack,
          failures: body.failures,
        });
      } catch (err) {
        send({ type: "pipeline-finished", status: "failed", artifacts: {} });
        console.error(err);
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
