/**
 * Run the whole crew from the terminal.
 *
 *   npm run pipeline -- <requirement.md> [--context context.md] [--stack "Next.js, Node"]
 *                       [--failures failures.json] [--out ./out] [--stop-after test-designer]
 *
 * Writes artifacts.json, a Markdown report and the generated Playwright files to --out.
 * Built for consulting work: point --context and --out at a private client workspace.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { AgentId, FailedRun, Orchestrator, PipelineArtifacts, createProvider, isAgentId } from "../src";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    context: { type: "string" },
    stack: { type: "string" },
    failures: { type: "string" },
    out: { type: "string" },
    "stop-after": { type: "string" },
  },
});

const file = positionals[0];
if (!file) {
  console.error("Usage: npm run pipeline -- <requirement.md> [--context file] [--stack text] [--failures file.json] [--out dir] [--stop-after agent]");
  process.exit(1);
}
const stopAfter = values["stop-after"];
if (stopAfter && !isAgentId(stopAfter)) {
  console.error(`Unknown agent for --stop-after: ${stopAfter}`);
  process.exit(1);
}

const requirement = await readFile(file, "utf8");
const context = values.context ? await readFile(values.context, "utf8") : undefined;
const failures: FailedRun[] | undefined = values.failures ? JSON.parse(await readFile(values.failures, "utf8")) : undefined;
const out = resolve(values.out ?? process.env.GENQA_OUT_DIR ?? "out");

const llm = createProvider();
console.log(`Provider: ${llm.name}\n`);

const result = await new Orchestrator(llm, {
  onEvent: (e) => {
    if (e.type === "stage-started") process.stdout.write(`▶ ${e.name}... `);
    if (e.type === "stage-completed") {
      const failed = e.run.checks.filter((c) => !c.passed);
      console.log(`done in ${e.run.durationMs} ms` + (failed.length ? ` — ${failed.length} check(s) need review` : ""));
      for (const c of failed) console.log(`   ${c.severity === "error" ? "✖" : "⚠"} ${c.message}`);
    }
    if (e.type === "stage-failed") console.log(`failed: ${e.error}`);
  },
}).run({ requirement, context, techStack: values.stack, failures, stopAfter: stopAfter as AgentId | undefined });

await mkdir(out, { recursive: true });
await writeFile(join(out, "artifacts.json"), JSON.stringify(result.artifacts, null, 2));
await writeFile(join(out, "report.md"), toMarkdown(result.artifacts, result.status));
for (const f of result.artifacts.automation?.files ?? []) {
  const target = join(out, "playwright", f.path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, f.content);
}
console.log(`\nPipeline ${result.status}. Artifacts in ${out}`);

/** A readable report to share with a client or a team. */
function toMarkdown(a: PipelineArtifacts, status: string): string {
  const lines: string[] = [`# QA report: ${a.analysis?.feature ?? "feature"}`, "", `Pipeline status: ${status}`, ""];
  if (a.analysis) {
    lines.push("## User stories", "");
    for (const s of a.analysis.userStories) {
      lines.push(`**${s.id}.** As a ${s.asA}, I want ${s.iWant}, so that ${s.soThat}.`, ...s.acceptanceCriteria.map((c) => `- ${c}`), "");
    }
    lines.push("## Risks", "", "| Id | Risk | Exposure |", "|---|---|---|");
    for (const r of a.analysis.risks) lines.push(`| ${r.id} | ${r.description} | ${r.likelihood * r.impact} |`);
    lines.push("", "## Open questions", "", ...a.analysis.openQuestions.map((q) => `- ${q}`), "");
  }
  if (a.staticReview) {
    lines.push(`## Static review (testability ${a.staticReview.testabilityScore}/100)`, "");
    for (const f of a.staticReview.findings) lines.push(`- **${f.id} ${f.type}** (${f.reference}): ${f.issue} → ${f.suggestion}`);
    lines.push("");
  }
  if (a.plan) {
    lines.push("## Test plan", "", a.plan.objective, "", "Exit criteria:", ...a.plan.exitCriteria.map((e) => `- ${e}`), "");
  }
  if (a.suite) {
    lines.push("## Test cases", "", "| Id | Title | Technique | Priority | Traces |", "|---|---|---|---|---|");
    for (const t of a.suite.cases) lines.push(`| ${t.id} | ${t.title} | ${t.technique} | ${t.priority} | ${[...t.storyRefs, ...t.riskRefs].join(" ")} |`);
    lines.push("");
  }
  if (a.review) {
    lines.push(`## Peer review: ${a.review.verdict}`, "", a.review.summary, "");
    for (const f of a.review.findings) lines.push(`- **${f.severity}** ${f.target}: ${f.issue} (fix: ${f.fix})`);
    lines.push("");
  }
  for (const b of a.bugs ?? []) {
    lines.push(`## Bug: ${b.title}`, "", `${b.severity} · ${b.priority} · ${b.classification}`, "", ...b.stepsToReproduce.map((s, i) => `${i + 1}. ${s}`), "", `Expected: ${b.expected}`, "", `Actual: ${b.actual}`, "");
  }
  return lines.join("\n");
}
