"use client";

import { useRef, useState } from "react";
import { AgentIcon } from "@/components/AgentIcon";
import type { AgentId, AgentRun, PipelineArtifacts, PipelineEvent } from "@genqa/core";
import { RunCard, totalTokens } from "@/components/ArtifactView";
import { MatrixFor } from "@/components/Traceability";
import { MODULES, SAMPLE_FAILURE, SAMPLE_REQUIREMENT, moduleByAgent } from "@/lib/modules";

type StageState = "pending" | "running" | "done" | "approved" | "rejected" | "failed";
type Event = PipelineEvent | { type: "provider"; name: string };

export default function StudioPage() {
  const [requirement, setRequirement] = useState(SAMPLE_REQUIREMENT);
  const [techStack, setTechStack] = useState("Next.js frontend, Node.js REST API, PostgreSQL");
  const [withFailure, setWithFailure] = useState(true);
  const [stepByStep, setStepByStep] = useState(true);
  const [stages, setStages] = useState<Partial<Record<AgentId, StageState>>>({});
  const [runs, setRuns] = useState<AgentRun<unknown>[]>([]);
  const [selected, setSelected] = useState<AgentId>();
  const [status, setStatus] = useState<string>();
  const [provider, setProvider] = useState<string>();
  /** The stage waiting for a human decision, in step-by-step mode. */
  const [gate, setGate] = useState<AgentId>();
  const [busy, setBusy] = useState(false);
  const approved = useRef<PipelineArtifacts>({});
  const order = useRef<AgentId[]>([]);
  /** Artifacts of the last step, kept until the person approves them. */
  const pending = useRef<PipelineArtifacts>({});

  function handle(event: Event, step: boolean) {
    switch (event.type) {
      case "provider":
        setProvider(event.name);
        break;
      case "pipeline-started":
        if (!step) setStages(Object.fromEntries(event.stages.map((s) => [s, "pending"])));
        break;
      case "stage-started":
        setStages((s) => ({ ...s, [event.agentId]: "running" }));
        break;
      case "stage-completed":
        setStages((s) => ({ ...s, [event.agentId]: "done" }));
        setRuns((r) => [...r.filter((x) => x.agentId !== event.agentId), event.run]);
        setSelected(step ? event.agentId : (cur) => cur ?? event.agentId);
        if (step) {
          setGate(event.agentId);
          setStatus(`${moduleByAgent(event.agentId)?.title} finished. Review its work, then approve or reject.`);
        }
        break;
      case "stage-failed":
        setStages((s) => ({ ...s, [event.agentId]: "failed" }));
        setGate(undefined);
        setStatus(`${event.agentId} failed: ${event.error}`);
        break;
      case "pipeline-finished":
        if (step) {
          pending.current = event.artifacts;
          if (event.status === "failed") setStatus((cur) => cur ?? "Pipeline failed");
        } else {
          setStatus((cur) => (event.status === "completed" ? "Completed. Review every artifact before you approve it." : cur ?? `Pipeline ${event.status}`));
        }
        break;
    }
  }

  async function call(body: object, step: boolean) {
    const res = await fetch("/api/pipeline", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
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
      for (const line of lines) if (line.trim()) handle(JSON.parse(line), step);
    }
  }

  const input = () => ({ requirement, techStack, failures: withFailure ? [SAMPLE_FAILURE] : [] });

  async function runStage(agentId: AgentId) {
    setBusy(true);
    setStatus(`Running ${moduleByAgent(agentId)?.title}…`);
    try {
      await call({ ...input(), stopAfter: agentId, previous: approved.current }, true);
    } catch (err) {
      setStatus((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function start() {
    if (busy) return;
    setRuns([]);
    setSelected(undefined);
    setGate(undefined);
    approved.current = {};
    pending.current = {};
    if (stepByStep) {
      order.current = MODULES.map((m) => m.agentId).filter((id) => id !== "bug-reporter" || withFailure);
      setStages(Object.fromEntries(order.current.map((id) => [id, "pending"])));
      await runStage(order.current[0]);
      return;
    }
    setStages({});
    setBusy(true);
    setStatus("Running…");
    try {
      await call(input(), false);
    } catch (err) {
      setStatus((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    if (!gate) return;
    const current = gate;
    approved.current = pending.current;
    setStages((s) => ({ ...s, [current]: "approved" }));
    setGate(undefined);
    const next = order.current[order.current.indexOf(current) + 1];
    if (next) await runStage(next);
    else setStatus("Completed. You approved every artifact.");
  }

  function reject() {
    if (!gate) return;
    setStages((s) => ({ ...s, [gate]: "rejected" }));
    setStatus(`Stopped at the gate: you rejected the ${moduleByAgent(gate)?.title}. Nothing after it ran.`);
    setGate(undefined);
  }

  const current = runs.find((r) => r.agentId === selected);
  const visible = MODULES.map((m) => m.agentId).filter((id) => id in stages);
  const icon: Record<StageState, string> = { pending: "", running: "…", done: "✓", approved: "✓", rejected: "✖", failed: "✖" };
  const stateLabel: Record<StageState, string> = {
    pending: "waiting",
    running: "running",
    done: "done, waiting for you",
    approved: "approved",
    rejected: "rejected",
    failed: "failed",
  };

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
            <label className="check">
              <input type="checkbox" checked={stepByStep} onChange={(e) => setStepByStep(e.target.checked)} />
              Step by step: stop after each agent for my approval
            </label>
            <button className="button" onClick={start} disabled={busy}>
              Run pipeline
            </button>
            {provider && <p className="muted small">Provider: {provider}</p>}
            {runs.length > 0 && (() => {
              const t = totalTokens(runs);
              return (
                <p className="muted small" data-testid="token-total">
                  Tokens so far: {t.input.toLocaleString("en-US")} in → {t.output.toLocaleString("en-US")} out
                  {t.cached ? ` · ${t.cached} answer${t.cached > 1 ? "s" : ""} from cache` : ""}
                </p>
              );
            })()}
            {status && (
              <p className="status" role="status">
                {status}
              </p>
            )}
          </div>
        </div>
      </section>

      {visible.length > 0 && (
        <section className="studio">
          <ol className="timeline" aria-label="Pipeline progress">
            {visible.map((id) => {
              const m = moduleByAgent(id)!;
              const state = stages[id] ?? "pending";
              const viewable = runs.some((r) => r.agentId === id);
              return (
                <li key={id}>
                  <button
                    className={`stage ${state === "approved" ? "done" : state === "rejected" ? "failed" : state} ${selected === id ? "selected" : ""}`}
                    disabled={!viewable}
                    onClick={() => setSelected(id)}
                    data-testid={`stage-${id}`}
                    data-state={state}
                  >
                    <AgentIcon agentId={id} size={18} />
                    <span>{m.title}</span>
                    <span className="state" aria-hidden="true">
                      {icon[state]}
                    </span>
                    <span className="sr-only">, {stateLabel[state]}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div>
            {gate && (
              <div className="gate panel" role="region" aria-label="Human gate">
                <p>
                  <b>Your decision.</b> Read the {moduleByAgent(gate)?.title}&apos;s work and its code checks below. Approve to pass it to
                  the next agent, or reject to stop the crew here.
                </p>
                <div className="cta">
                  <button className="button" onClick={approve} disabled={busy}>
                    Approve and continue
                  </button>
                  <button className="button ghost" onClick={reject} disabled={busy}>
                    Reject and stop
                  </button>
                </div>
              </div>
            )}
            {current ? <RunCard run={current} title={moduleByAgent(current.agentId)!.title} /> : <p className="muted">Waiting for the first agent…</p>}
            {current?.agentId === "test-designer" && <MatrixFor runs={runs} />}
          </div>
        </section>
      )}
    </>
  );
}
