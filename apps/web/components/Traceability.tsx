import type { AgentRun, RequirementsAnalysis, TestSuite } from "@genqa/core";

/**
 * Traceability matrix: for every story and every risk, the test cases that
 * claim to cover it. Empty rows are gaps. A row with cases is only "covered":
 * whether those cases really test it is the reviewer's call.
 */
export function TraceabilityMatrix({ analysis, suite }: { analysis: RequirementsAnalysis; suite: TestSuite }) {
  const rows = [
    ...analysis.userStories.map((s) => ({
      id: s.id,
      label: s.iWant,
      cases: suite.cases.filter((t) => t.storyRefs.includes(s.id)).map((t) => t.id),
    })),
    ...analysis.risks.map((r) => ({
      id: r.id,
      label: `${r.description} (exposure ${r.likelihood * r.impact})`,
      cases: suite.cases.filter((t) => t.riskRefs.includes(r.id)).map((t) => t.id),
    })),
  ];
  return (
    <section className="panel" aria-label="Traceability matrix" data-testid="traceability-matrix">
      <h4>Traceability matrix</h4>
      <table>
        <thead>
          <tr>
            <th>Story / risk</th>
            <th>What it is about</th>
            <th>Covered by</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.id}</td>
              <td>{r.label}</td>
              <td>{r.cases.length ? r.cases.join(", ") : <span className="badge bad">no cases</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Covered means a case points here. Whether it really tests it is your call.</p>
    </section>
  );
}

/** Renders the matrix when both the Test Designer's suite and the analysis it used are available. */
export function MatrixFor({ runs }: { runs: AgentRun<unknown>[] }) {
  const suite = runs.find((r) => r.agentId === "test-designer")?.output as TestSuite | undefined;
  const analysis = runs.find((r) => r.agentId === "requirements-analyst")?.output as RequirementsAnalysis | undefined;
  return suite && analysis ? <TraceabilityMatrix analysis={analysis} suite={suite} /> : null;
}
