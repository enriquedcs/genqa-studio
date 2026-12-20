"use client";

import { useState } from "react";
import type { AgentRun, PipelineArtifacts, PipelineEvent } from "@genqa/core";
import { buildOnePagePlan, toMarkdown, type OnePagePlan, type PlanBase } from "@genqa/core/export";
import { RunCard } from "@/components/ArtifactView";
import { SAMPLE_REQUIREMENT } from "@/lib/modules";

type Format = "docx" | "pdf" | "md";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "test-plan";

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function PlanPage() {
  const [requirement, setRequirement] = useState(SAMPLE_REQUIREMENT);
  const [base, setBase] = useState<PlanBase>({
    project: "Login",
    release: "",
    startDate: "",
    endDate: "",
    testLead: "",
    testLeadRole: "Test lead",
    whatWeWillTest: "",
    notes: "",
  });
  const [artifacts, setArtifacts] = useState<PipelineArtifacts>();
  const [plannerRun, setPlannerRun] = useState<AgentRun<unknown>>();
  const [status, setStatus] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [format, setFormat] = useState<Format>("docx");

  const set = (key: keyof PlanBase) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setBase((b) => ({ ...b, [key]: e.target.value }));

  async function generate() {
    setBusy(true);
    setReviewed(false);
    setArtifacts(undefined);
    setPlannerRun(undefined);
    setStatus("The crew is drafting the plan: analysis, static review, architecture, plan…");
    try {
      const context = [base.whatWeWillTest && `What we will test: ${base.whatWeWillTest}`, base.notes && `Notes and assumptions: ${base.notes}`]
        .filter(Boolean)
        .join("\n");
      const res = await fetch("/api/pipeline", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requirement, stopAfter: "test-planner", context: context || undefined }),
      });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as PipelineEvent;
          if (event.type === "stage-completed" && event.agentId === "test-planner") setPlannerRun(event.run);
          if (event.type === "stage-failed") throw new Error(`${event.agentId} failed: ${event.error}`);
          if (event.type === "pipeline-finished") setArtifacts(event.artifacts);
        }
      }
      setStatus("Draft ready. Read it, fix what needs fixing with your team, then approve and export.");
    } catch (err) {
      setStatus((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const doc: OnePagePlan | undefined =
    artifacts?.analysis && artifacts.plan
      ? buildOnePagePlan(base, {
          analysis: artifacts.analysis,
          plan: artifacts.plan,
          architecture: artifacts.architecture,
          staticReview: artifacts.staticReview,
        })
      : undefined;

  async function exportPlan() {
    if (!doc || !reviewed) return;
    const name = `${slug(base.project)}-test-plan`;
    if (format === "md") download(new Blob([toMarkdown(doc)], { type: "text/markdown" }), `${name}.md`);
    if (format === "docx") {
      const { planToDocx } = await import("@/lib/plan-docx");
      download(await planToDocx(doc), `${name}.docx`);
    }
    if (format === "pdf") window.print();
  }

  return (
    <>
      <section className="no-print">
        <p className="eyebrow">One-page plan</p>
        <h1>A test plan people actually read</h1>
        <p className="muted">
          Give the crew the base only you know. It drafts a risk-based plan on one page; you review it, approve it and export it as
          Word, PDF or Markdown.
        </p>
        <div className="two">
          <div>
            <label className="field">
              Requirement
              <textarea rows={7} value={requirement} onChange={(e) => setRequirement(e.target.value)} />
            </label>
            <label className="field">
              What we will test
              <textarea
                rows={3}
                value={base.whatWeWillTest}
                onChange={set("whatWeWillTest")}
                placeholder="Scope, priorities or constraints the planner should follow. E.g. lockout and sessions first; web only, no mobile app."
              />
            </label>
            <label className="field">
              Notes and assumptions
              <textarea rows={2} value={base.notes} onChange={set("notes")} placeholder="Environments, dependencies, people, anything the reader should know." />
            </label>
          </div>
          <div>
            <label className="field">
              Project or feature
              <input value={base.project} onChange={set("project")} />
            </label>
            <label className="field">
              Release or version
              <input value={base.release} onChange={set("release")} placeholder="e.g. 2.4" />
            </label>
            <div className="two tight">
              <label className="field">
                Testing starts
                <input type="date" value={base.startDate} onChange={set("startDate")} />
              </label>
              <label className="field">
                Testing ends
                <input type="date" value={base.endDate} onChange={set("endDate")} />
              </label>
            </div>
            <label className="field">
              Test lead who approves
              <input value={base.testLead} onChange={set("testLead")} placeholder="Name" />
            </label>
            <label className="field">
              Role
              <input value={base.testLeadRole} onChange={set("testLeadRole")} />
            </label>
            <button className="button" onClick={generate} disabled={busy || !requirement.trim()}>
              Generate plan
            </button>
            {status && (
              <p className="status" role="status">
                {status}
              </p>
            )}
          </div>
        </div>
      </section>

      {plannerRun && (
        <section className="no-print">
          <RunCard run={plannerRun} title="Test Planner" />
        </section>
      )}

      {doc && (
        <>
          <section className="panel gate no-print" role="region" aria-label="Export">
            <label className="check">
              <input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />
              I reviewed this plan with my team and approve it for export
            </label>
            <div className="cta">
              <label className="field inline">
                Export as
                <select value={format} onChange={(e) => setFormat(e.target.value as Format)} aria-label="Export format">
                  <option value="docx">Word (.docx)</option>
                  <option value="pdf">PDF (print, then Save as PDF)</option>
                  <option value="md">Markdown (.md)</option>
                </select>
              </label>
              <button className="button" onClick={exportPlan} disabled={!reviewed}>
                Export plan
              </button>
            </div>
            {!reviewed && <p className="muted small">Export unlocks after you review the plan. AI drafts, code verifies, you sign off.</p>}
          </section>
          <PlanPreview plan={doc} />
        </>
      )}
    </>
  );
}

function PlanPreview({ plan }: { plan: OnePagePlan }) {
  const List = ({ items }: { items: string[] }) => (
    <ul>
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  );
  return (
    <article className="plan-doc print-area" data-testid="plan-preview">
      <h2>{plan.title}</h2>
      {plan.meta.length > 0 && <p className="plan-meta">{plan.meta.map((m) => `${m.label}: ${m.value}`).join("  ·  ")}</p>}
      <h3>Objective</h3>
      <p>{plan.objective}</p>
      {plan.whatWeWillTest && (
        <>
          <h3>What we will test</h3>
          <p>{plan.whatWeWillTest}</p>
        </>
      )}
      <div className="plan-two">
        <div>
          <h3>In scope</h3>
          <List items={plan.inScope} />
        </div>
        <div>
          <h3>Out of scope</h3>
          <List items={plan.outOfScope} />
        </div>
      </div>
      <h3>Approach</h3>
      <p>{plan.approach}</p>
      {plan.layers.length > 0 && <List items={plan.layers} />}
      <h3>Risks and priorities</h3>
      <table>
        <thead>
          <tr>
            <th>Risk</th>
            <th>Description</th>
            <th>Exposure</th>
            <th>Priority</th>
            <th>Why</th>
          </tr>
        </thead>
        <tbody>
          {plan.risks.map((r) => (
            <tr key={r.id}>
              <td>{r.id}</td>
              <td>{r.description}</td>
              <td>{r.exposure}</td>
              <td>{r.priority}</td>
              <td>{r.rationale}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="plan-two">
        <div>
          <h3>Entry criteria</h3>
          <List items={plan.entryCriteria} />
        </div>
        <div>
          <h3>Exit criteria</h3>
          <List items={plan.exitCriteria} />
        </div>
      </div>
      {plan.openQuestions.length > 0 && (
        <>
          <h3>Open questions (answer before testing starts)</h3>
          <List items={plan.openQuestions} />
        </>
      )}
      <div className="plan-two">
        <div>
          <h3>Deliverables</h3>
          <List items={plan.deliverables} />
        </div>
        <div>
          <h3>Roles</h3>
          <List items={plan.roles.map((r) => `${r.role}: ${r.responsibility}`)} />
        </div>
      </div>
      {plan.notes && (
        <>
          <h3>Notes and assumptions</h3>
          <p>{plan.notes}</p>
        </>
      )}
      <h3>Approval</h3>
      <p>
        Reviewed and approved by <b>{plan.approval.name || "________________"}</b> ({plan.approval.role}). Date: ____________ Signature:
        ____________
      </p>
      <p className="plan-foot">Drafted with GenQA Studio: AI drafts, code verifies, you sign off.</p>
    </article>
  );
}
