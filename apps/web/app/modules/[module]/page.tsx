"use client";

import Link from "next/link";
import { AgentIcon } from "@/components/AgentIcon";
import { useParams } from "next/navigation";
import { useState } from "react";
import type { AgentRun } from "@genqa/core";
import { RunCard } from "@/components/ArtifactView";
import { MatrixFor } from "@/components/Traceability";
import { MODULES, SAMPLE_FAILURE, SAMPLE_REQUIREMENT, moduleBySlug } from "@/lib/modules";

export default function ModulePage() {
  const { module: slug } = useParams<{ module: string }>();
  const mod = moduleBySlug(slug);
  const [requirement, setRequirement] = useState(SAMPLE_REQUIREMENT);
  const [failure, setFailure] = useState(JSON.stringify(SAMPLE_FAILURE, null, 2));
  const [runs, setRuns] = useState<AgentRun<unknown>[]>([]);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  if (!mod) {
    return (
      <section>
        <h1>Module not found</h1>
        <Link href="/">Back to the crew</Link>
      </section>
    );
  }

  async function run() {
    setLoading(true);
    setError(undefined);
    setRuns([]);
    try {
      let body: unknown;
      if (mod!.input === "failure") {
        try {
          body = { failure: JSON.parse(failure) };
        } catch {
          throw new Error("The failed run must be valid JSON");
        }
      } else {
        body = { requirement };
      }
      const res = await fetch(`/api/agents/${mod!.agentId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setRuns(data.runs);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const mine = runs.find((r) => r.agentId === mod.agentId);
  const earlier = runs.filter((r) => r.agentId !== mod.agentId);

  return (
    <div className="module-layout">
      <aside className="sidebar">
        {MODULES.map((m) => (
          <Link
            key={m.slug}
            href={`/modules/${m.slug}`}
            className={m.slug === slug ? "active" : ""}
            aria-current={m.slug === slug ? "page" : undefined}
          >
            <AgentIcon agentId={m.agentId} size={18} /> {m.title}
          </Link>
        ))}
      </aside>

      <section>
        <h1>
          <span className="title-icon">
            <AgentIcon agentId={mod.agentId} size={28} />
          </span>
          {mod.title}
        </h1>
        <p className="meta">
          <span className="lifecycle-label">{mod.lifecycle}</span> · Book chapter {mod.chapter}
        </p>
        <p className="lead">{mod.tagline}</p>

        {mod.input === "failure" ? (
          <label className="field">
            Failed run (from CI or a Playwright report)
            <textarea rows={10} value={failure} onChange={(e) => setFailure(e.target.value)} spellCheck={false} className="mono" />
          </label>
        ) : (
          <label className="field">
            Requirement
            <textarea rows={8} value={requirement} onChange={(e) => setRequirement(e.target.value)} />
          </label>
        )}
        <button className="button" onClick={run} disabled={loading}>
          {loading ? "Running…" : `Run ${mod.title}`}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        {mine && <RunCard run={mine} title={mod.title} />}
        {mine?.agentId === "test-designer" && <MatrixFor runs={runs} />}
        {mine?.agentId === "test-planner" && (
          <p className="muted">
            Need it as a document? <Link href="/plan">Export a one-page plan</Link> in Word, PDF or Markdown.
          </p>
        )}
        {earlier.length > 0 && (
          <details className="earlier">
            <summary>Artifacts this agent built on ({earlier.length})</summary>
            {earlier.map((r) => (
              <RunCard key={r.agentId} run={r} title={MODULES.find((m) => m.agentId === r.agentId)?.title ?? r.agentId} />
            ))}
          </details>
        )}
      </section>
    </div>
  );
}
