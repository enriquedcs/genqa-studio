import { AgentDefinition, Check, check, section } from "../agent";
import { AutomationBundle, CodeFile, RequirementsAnalysis, TestArchitecture, TestSuite } from "../types";
import { Checker } from "../validate";

export interface AutomationInput {
  analysis: RequirementsAnalysis;
  suite: TestSuite;
  architecture?: TestArchitecture;
  baseUrl?: string;
}

/** Quality gates: rules a generated test must pass before it is accepted. */
export function lintPlaywrightFile(file: CodeFile): Check[] {
  const c = file.content;
  const name = file.path;
  const isSpec = /\.spec\.ts$/.test(name);
  const checks: Check[] = [
    check(`${name}:no-hard-waits`, !/waitForTimeout\s*\(|setTimeout\s*\(/.test(c), `${name}: no hard waits`),
    check(`${name}:no-only`, !/\btest\.only\s*\(|\bdescribe\.only\s*\(/.test(c), `${name}: no test.only left behind`),
    check(
      `${name}:no-xpath`,
      !/xpath=|\/\/(div|span|button|input|a)\[/.test(c),
      `${name}: no XPath locators`,
      "warning",
    ),
    check(`${name}:no-secrets`, !/(api[_-]?key|password)\s*[:=]\s*["'][^"']{12,}["']/i.test(c), `${name}: no hard-coded secrets`),
  ];
  if (isSpec) {
    checks.push(
      check(`${name}:imports-playwright`, /from\s+["']@playwright\/test["']|from\s+["']\.\.?\//.test(c), `${name}: imports from @playwright/test or local fixtures`),
      check(`${name}:has-assertions`, /expect\s*\(/.test(c), `${name}: contains assertions`),
      check(
        `${name}:user-facing-locators`,
        /getBy(Role|Label|Text|Placeholder|TestId)\s*\(/.test(c),
        `${name}: uses user-facing locators (getByRole, getByLabel...)`,
        "warning",
      ),
    );
  }
  return checks;
}

export const automationEngineer: AgentDefinition<AutomationInput, AutomationBundle> = {
  id: "automation-engineer",
  name: "Automation Engineer",
  role: "an SDET who writes maintainable Playwright tests in TypeScript",
  description: "Writes Playwright + TypeScript tests (Page Objects, fixtures) for the automatable test cases.",
  instructions: `Automate the test cases marked automate=true with Playwright Test and TypeScript.
Rules:
- Follow the architecture's patterns: Page Object Model classes in pages/, specs in tests/, shared fixtures in fixtures/.
- Use user-facing locators: getByRole, getByLabel, getByText, getByTestId. No XPath, no CSS chains tied to layout.
- Never use waitForTimeout or sleeps; rely on Playwright auto-waiting and web-first assertions (await expect(...).toBeVisible()).
- One test per test case. Put the test case id in the title, e.g. test('TC-01 valid login redirects to dashboard', ...).
- Read secrets and credentials from process.env, never hard-code them.
- List the ids you automated in coveredCases and anything a human must finish in notes.
Return JSON:
{"framework": "playwright", "language": "typescript",
 "files": [{"path": "tests/login.spec.ts", "content": string}],
 "coveredCases": ["TC-01"], "notes": [string]}`,

  buildPrompt: (input) =>
    [
      section("Feature", `${input.analysis.feature}: ${input.analysis.summary}`),
      section("Test cases to automate", input.suite.cases.filter((t) => t.automate)),
      input.architecture
        ? section("Architecture", { patterns: input.architecture.patterns, folderStructure: input.architecture.folderStructure })
        : "",
      section("Base URL", input.baseUrl ?? "read it from the BASE_URL environment variable"),
    ]
      .filter(Boolean)
      .join("\n\n"),

  parse(data) {
    const c = new Checker();
    const root = c.object(data, "automation");
    const result: AutomationBundle = {
      framework: c.oneOf(root, "framework", "automation", ["playwright"] as const),
      language: c.oneOf(root, "language", "automation", ["typescript"] as const),
      files: c.array(root, "files", "automation", { min: 1 }).map((f, i) => {
        const p = `files[${i}]`;
        const o = c.object(f, p);
        return { path: c.string(o, "path", p), content: c.string(o, "content", p) };
      }),
      coveredCases: c.strings(root, "coveredCases", "automation", { min: 1 }),
      notes: c.strings(root, "notes", "automation"),
    };
    return c.done(result);
  },

  check(out, input) {
    const toAutomate = input.suite.cases.filter((t) => t.automate).map((t) => t.id);
    const missing = toAutomate.filter((id) => !out.coveredCases.includes(id));
    const titled = out.coveredCases.filter((id) => !out.files.some((f) => f.content.includes(id)));
    const unsafePaths = out.files.filter((f) => f.path.includes("..") || f.path.startsWith("/"));
    return [
      check(
        "covers-automatable-cases",
        missing.length === 0,
        missing.length === 0 ? "All automate=true cases are covered" : `Not automated yet: ${missing.join(", ")}`,
        "warning",
      ),
      check(
        "ids-in-titles",
        titled.length === 0,
        titled.length === 0 ? "Every covered case id appears in a test title" : `Ids missing from code: ${titled.join(", ")}`,
      ),
      check("safe-paths", unsafePaths.length === 0, "Generated files stay inside the project"),
      ...out.files.flatMap(lintPlaywrightFile),
    ];
  },
};
