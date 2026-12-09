"use client";

import { useRef, useState } from "react";
import type { AgentId, AgentRun, PipelineEvent } from "@genqa/core";
import { RunCard } from "@/components/ArtifactView";
import { MODULES, SAMPLE_FAILURE, SAMPLE_REQUIREMENT, moduleByAgent } from "@/lib/modules";

type StageState = "pending" | "running" | "done" | "failed";

export default function StudioPage() {
  const [requirement, setRequirement] = useState(SAMPLE_REQUIREMENT);
  const [techStack, setTechStack] = useState("Next.js frontend, Node.js REST API, PostgreSQL");
  const [withFailure, setWithFailure] = useState(true);
  const [stages, setStages] = useState<Partial<Record<AgentId, StageState>>>({});
  const [runs, setRuns] = useState<AgentRun<unknown>[]>([]);
  const [selected, setSelected] = useState<AgentId>();
  const [status, setStatus] = useState<string>();
  const [provider, setProvider] = useState<string>();
  const running = useRef(false);

  function handle(event: PipelineEvent | { type: "provider"; name: string }) {
    switch (event.type) {
      case "provider":
        setProvider(event.name);
        break;
      case "pipeline-started":
        setStages(Object.fromEntries(event.stages.map((s) => [s, "pending"])));
        break;
      case "stage-started":
        setStages((s) => ({ ...s, [event.agentId]: "running" }));
        break;
      case "stage-completed":
        setStages((s) => ({ ...s, [event.agentId]: "done" }));
        setRuns((r) => [...r, event.run]);
        setSelected((cur) => cur ?? event.agentId);
        break;
      case "stage-failed":
        setStages((s) => ({ ...s, [event.agentId]: "failed" }));
        setStatus(`${event.agentId} failed: ${event.error}`);
        break;
      case "pipeline-finished":
        setStatus((cur) => (event.status === "completed" ? "Completed. Review every artifact before you approve it." : cur ?? `Pipeline ${event.status}`));
        break;
    }
  }

  async function start() {
    if (running.current) return;
    running.current = true;
    setRuns([]);
    setStages({});
    setSelected(undefined);
    setStatus("Running…");
    try {
      const res = await fetch("/api/pipeline", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requirement, techStack, failures: withFailure ? [SAMPLE_FAILURE] : [] }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) if (line.trim()) handle(JSON.parse(line));
      }
    } catch (err) {
      setStatus((err as Error).message);
    } finally {
      running.current = false;
    }
  }

  const current = runs.find((r) => r.agentId === selected);
  const order = MODULES.map((m) => m.agentId).filter((id) => id in stages);

  return (
    <>
      <section>
        <p className="eyebrow">Studio</p>
        <h1>Run the whole crew</h1>
        <div className="two">
          <label className="field">
            Requirement
            <textarea rows={9} value={requirement} onChange={(e) => setRequirement(e.target.value)} />
          </label>
          <div>
            <label className="field">
              Tech stack
              <input value={techStack} onChange={(e) => setTechStack(e.target.value)} />
            </label>
            <label className="check">
              <input type="checkbox" checked={withFailure} onChange={(e) => setWithFailure(e.target.checked)} />
              Include a failed CI run for the Bug Reporter
            </label>
            <button className="button" onClick={start} disabled={status === "Running…"}>
              Run pipeline
            </button>
            {provider && <p className="muted small">Provider: {provider}</p>}
            {status && (
              <p className="status" role="status">
                {status}
              </p>
            )}
          </div>
        </div>
      </section>

      {order.length > 0 && (
        <section className="studio">
          <ol className="timeline" aria-label="Pipeline progress">
            {order.map((id) => {
              const m = moduleByAgent(id)!;
              const state = stages[id] ?? "pending";
              return (
                <li key={id}>
                  <button
                    className={`stage ${state} ${selected === id ? "selected" : ""}`}
                    disabled={state !== "done"}
                    onClick={() => setSelected(id)}
                    data-testid={`stage-${id}`}
                    data-state={state}
                  >
                    <span aria-hidden>{m.icon}</span>
                    <span>{m.title}</span>
                    <span className="state">{state === "done" ? "✓" : state === "running" ? "…" : state === "failed" ? "✖" : ""}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div>{current ? <RunCard run={current} title={moduleByAgent(current.agentId)!.title} /> : <p className="muted">Waiting for the first agent…</p>}</div>
        </section>
      )}
    </>
  );
}
