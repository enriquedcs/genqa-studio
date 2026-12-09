/**
 * Run the whole crew from the terminal:
 *   npm run pipeline -w @genqa/core -- ../../examples/requirements/login.md
 * Writes every artifact to ./out/ and the generated Playwright files to ./out/playwright/.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Orchestrator, createProvider } from "../src";

const file = process.argv[2];
if (!file) {
  console.error("Usage: npm run pipeline -- <requirement.md>");
  process.exit(1);
}

const requirement = await readFile(file, "utf8");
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
}).run({ requirement });

const out = join(process.cwd(), "out");
await mkdir(out, { recursive: true });
await writeFile(join(out, "artifacts.json"), JSON.stringify(result.artifacts, null, 2));
for (const f of result.artifacts.automation?.files ?? []) {
  const target = join(out, "playwright", f.path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, f.content);
}
console.log(`\nPipeline ${result.status}. Artifacts in ${out}`);
