"use client";

import { useState } from "react";
import type {
  AgentId,
  AgentRun,
  AutomationBundle,
  BugReport,
  Check,
  PeerReview,
  RequirementsAnalysis,
  StaticReview,
  TestArchitecture,
  TestPlan,
  TestSuite,
} from "@genqa/core";
import { splitRole } from "@genqa/core";

export function ChecksList({ checks }: { checks: Check[] }) {
  if (checks.length === 0) return null;
  const failed = checks.filter((c) => !c.passed).length;
  return (
    <details className="checks" open={failed > 0}>
      <summary>
        Code checks: {checks.length - failed}/{checks.length} passed
        {failed > 0 && <span className="badge warn">{failed} to review</span>}
      </summary>
      <ul>
        {checks.map((c) => (
          <li key={c.id} className={c.passed ? "ok" : c.severity}>
            <span aria-hidden>{c.passed ? "✓" : c.severity === "error" ? "✖" : "⚠"}</span> {c.message}
          </li>
        ))}
      </ul>
    </details>
  );
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="ghost small"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? "Copied" : label}
    </button>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items?.length) return null;
  return (
    <div className="block">
      <h4>{title}</h4>
      <ul>
        {items.map((i, n) => (
          <li key={n}>{i}</li>
        ))}
      </ul>
    </div>
  );
}

function Requirements({ a }: { a: RequirementsAnalysis }) {
  return (
    <>
      <p className="lead">{a.summary}</p>
      <div className="grid">
        {a.userStories.map((s) => (
          <article key={s.id} className="card">
            <span className="tag">{s.id}</span>
            <p>
              {splitRole(s.asA).lead} <b>{splitRole(s.asA).role}</b>, I want <b>{s.iWant}</b>, so that {s.soThat}.
            </p>
            <ul className="criteria">
              {s.acceptanceCriteria.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <h4>Risk map</h4>
      <table>
        <thead>
          <tr>
            <th>Risk</th>
            <th>Description</th>
            <th>L</th>
            <th>I</th>
            <th>Exposure</th>
          </tr>
        </thead>
        <tbody>
          {a.risks.map((r) => {
            const e = r.likelihood * r.impact;
            return (
              <tr key={r.id}>
                <td>{r.id}</td>
                <td>{r.description}</td>
                <td>{r.likelihood}</td>
                <td>{r.impact}</td>
                <td>
                  <span className={`badge ${e >= 6 ? "bad" : e >= 3 ? "warn" : "good"}`}>{e}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <List title="Business rules" items={a.businessRules} />
      <List title="Open questions for the product owner" items={a.openQuestions} />
    </>
  );
}

function Static({ r }: { r: StaticReview }) {
  return (
    <>
      <div className="score">
        <div className="meter">
          <div style={{ width: `${r.testabilityScore}%` }} />
        </div>
        <span>Testability {r.testabilityScore}/100</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Id</th>
            <th>Type</th>
            <th>Where</th>
            <th>Issue</th>
            <th>Suggestion</th>
          </tr>
        </thead>
        <tbody>
          {r.findings.map((f) => (
            <tr key={f.id}>
              <td>
                {f.id} {f.source === "code" && <span className="tag">code</span>}
              </td>
              <td>{f.type}</td>
              <td>{f.reference}</td>
              <td>{f.issue}</td>
              <td>{f.suggestion}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Architecture({ a }: { a: TestArchitecture }) {
  return (
    <>
      <h4>Test layers</h4>
      <div className="stack" role="img" aria-label="Share of tests per layer">
        {a.layers.map((l) => (
          <div key={l.name} className={`layer layer-${l.name}`} style={{ flexBasis: `${l.share}%` }}>
            {l.name} {l.share}%
          </div>
        ))}
      </div>
      <table>
        <tbody>
          {a.layers.map((l) => (
            <tr key={l.name}>
              <td>
                <b>{l.name}</b>
              </td>
              <td>{l.purpose}</td>
              <td>{l.tooling.join(", ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <List title="Patterns" items={a.patterns} />
      <div className="block">
        <h4>Test data</h4>
        <p>{a.testData}</p>
      </div>
      <List title="Environments" items={a.environments} />
      <div className="block">
        <h4>CI stages</h4>
        <ol className="pipeline-steps">
          {a.ciStages.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      </div>
      <pre className="code">{a.folderStructure}</pre>
    </>
  );
}

function Plan({ p }: { p: TestPlan }) {
  return (
    <>
      <p className="lead">{p.objective}</p>
      <div className="two">
        <List title="In scope" items={p.inScope} />
        <List title="Out of scope" items={p.outOfScope} />
      </div>
      <div className="block">
        <h4>Approach</h4>
        <p>{p.approach}</p>
      </div>
      <h4>Risk priorities</h4>
      <table>
        <tbody>
          {p.riskPriorities.map((r) => (
            <tr key={r.riskId}>
              <td>{r.riskId}</td>
              <td>
                <span className={`badge ${r.priority === "P1" ? "bad" : r.priority === "P2" ? "warn" : "good"}`}>{r.priority}</span>
              </td>
              <td>{r.rationale}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="two">
        <List title="Entry criteria" items={p.entryCriteria} />
        <List title="Exit criteria" items={p.exitCriteria} />
      </div>
      <List title="Deliverables" items={p.deliverables} />
      <List title="Roles" items={p.roles.map((r) => `${r.role}: ${r.responsibility}`)} />
    </>
  );
}

function Cases({ s }: { s: TestSuite }) {
  return (
    <table className="cases">
      <thead>
        <tr>
          <th>Id</th>
          <th>Title</th>
          <th>Technique</th>
          <th>Priority</th>
          <th>Traces</th>
          <th>Auto</th>
        </tr>
      </thead>
      <tbody>
        {s.cases.map((t) => (
          <tr key={t.id}>
            <td>{t.id}</td>
            <td>
              <details>
                <summary>{t.title}</summary>
                {t.preconditions.length > 0 && <p className="muted">Pre: {t.preconditions.join("; ")}</p>}
                <ol>
                  {t.steps.map((st, i) => (
                    <li key={i}>
                      {st.action} → <i>{st.expected}</i>
                    </li>
                  ))}
                </ol>
              </details>
            </td>
            <td>{t.technique}</td>
            <td>{t.priority}</td>
            <td>{[...t.storyRefs, ...t.riskRefs].join(" ")}</td>
            <td>{t.automate ? "✓" : "manual"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Automation({ b }: { b: AutomationBundle }) {
  const [active, setActive] = useState(0);
  const file = b.files[active];
  return (
    <>
      <p className="muted">
        Automated: {b.coveredCases.join(", ")} · {b.framework} / {b.language}
      </p>
      <div className="tabs" role="tablist">
        {b.files.map((f, i) => (
          <button key={f.path} role="tab" aria-selected={i === active} className={i === active ? "tab active" : "tab"} onClick={() => setActive(i)}>
            {f.path}
          </button>
        ))}
      </div>
      {file && (
        <div className="codewrap">
          <CopyButton text={file.content} />
          <pre className="code" data-testid="code">
            {file.content}
          </pre>
        </div>
      )}
      <List title="Notes for the human" items={b.notes} />
    </>
  );
}

function Review({ r }: { r: PeerReview }) {
  return (
    <>
      <p>
        <span className={`badge ${r.verdict === "approve" ? "good" : "bad"}`}>{r.verdict}</span> {r.summary}
      </p>
      <table>
        <tbody>
          {r.findings.map((f, i) => (
            <tr key={i}>
              <td>
                <span className={`badge ${f.severity === "blocker" ? "bad" : f.severity === "major" ? "warn" : "good"}`}>{f.severity}</span>
              </td>
              <td>{f.target}</td>
              <td>
                {f.issue}
                <br />
                <span className="muted">Fix: {f.fix}</span>
              </td>
              <td>{f.source === "code" && <span className="tag">code</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export function bugToMarkdown(b: BugReport): string {
  return [
    `## ${b.title}`,
    `**Severity:** ${b.severity} · **Priority:** ${b.priority} · **Type:** ${b.classification}`,
    `**Environment:** ${b.environment}`,
    b.preconditions.length ? `### Preconditions\n${b.preconditions.map((p) => `- ${p}`).join("\n")}` : "",
    `### Steps to reproduce\n${b.stepsToReproduce.map((s, i) => `${i + 1}. ${s}`).join("\n")}`,
    `### Expected\n${b.expected}`,
    `### Actual\n${b.actual}`,
    `### Evidence\n${b.evidence.map((e) => `- ${e}`).join("\n")}`,
    `**Suspected area:** ${b.suspectedArea}`,
    `**Labels:** ${b.labels.join(", ")}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function Bug({ b }: { b: BugReport }) {
  return (
    <article className="card bug">
      <header>
        <h4>{b.title}</h4>
        <CopyButton text={bugToMarkdown(b)} label="Copy as Markdown" />
      </header>
      <p>
        <span className="badge bad">{b.severity}</span> <span className="badge warn">{b.priority}</span>{" "}
        <span className="tag">{b.classification}</span> <span className="muted">{b.environment}</span>
      </p>
      <h4>Steps to reproduce</h4>
      <ol>
        {b.stepsToReproduce.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      <div className="two">
        <div className="block">
          <h4>Expected</h4>
          <p>{b.expected}</p>
        </div>
        <div className="block">
          <h4>Actual</h4>
          <p>{b.actual}</p>
        </div>
      </div>
      <List title="Evidence" items={b.evidence} />
      <p className="muted">Suspected area: {b.suspectedArea}</p>
    </article>
  );
}

export function ArtifactView({ agentId, output }: { agentId: AgentId; output: unknown }) {
  switch (agentId) {
    case "requirements-analyst":
      return <Requirements a={output as RequirementsAnalysis} />;
    case "static-tester":
      return <Static r={output as StaticReview} />;
    case "test-architect":
      return <Architecture a={output as TestArchitecture} />;
    case "test-planner":
      return <Plan p={output as TestPlan} />;
    case "test-designer":
      return <Cases s={output as TestSuite} />;
    case "automation-engineer":
      return <Automation b={output as AutomationBundle} />;
    case "peer-reviewer":
      return <Review r={output as PeerReview} />;
    case "bug-reporter":
      return <Bug b={output as BugReport} />;
  }
}

export function RunCard({ run, title }: { run: AgentRun<unknown>; title: string }) {
  return (
    <section className="panel" data-testid={`artifact-${run.agentId}`}>
      <header className="panel-head">
        <h3>{title}</h3>
        <span className="muted small">
          {run.model} · {run.durationMs} ms{run.attempts > 1 ? ` · ${run.attempts} attempts` : ""} · {tokenLabel(run)}
        </span>
      </header>
      <ArtifactView agentId={run.agentId} output={run.output} />
      <ChecksList checks={run.checks} />
      <details className="raw">
        <summary>JSON</summary>
        <pre className="code">{JSON.stringify(run.output, null, 2)}</pre>
      </details>
    </section>
  );
}

/** "1,234 → 567 tokens", or "cached · 0 tokens" when the answer cost nothing. */
export function tokenLabel(run: Pick<AgentRun<unknown>, "usage" | "cached">): string {
  if (run.cached) return "cached · 0 tokens";
  if (!run.usage) return "tokens n/a";
  return `${run.usage.inputTokens.toLocaleString("en-US")} → ${run.usage.outputTokens.toLocaleString("en-US")} tokens`;
}

/** Total tokens of several runs, for the Studio's status line. */
export function totalTokens(runs: AgentRun<unknown>[]) {
  return runs.reduce(
    (t, r) => ({ input: t.input + (r.usage?.inputTokens ?? 0), output: t.output + (r.usage?.outputTokens ?? 0), cached: t.cached + (r.cached ? 1 : 0) }),
    { input: 0, output: 0, cached: 0 },
  );
}
