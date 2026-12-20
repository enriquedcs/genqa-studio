import { AgentDefinition, check, section } from "../agent";
import { RequirementsAnalysis, TestArchitecture, TestLayer } from "../types";
import { Checker } from "../validate";

export interface ArchitectureInput {
  analysis: RequirementsAnalysis;
  /** e.g. "Next.js frontend, Node REST API, PostgreSQL". */
  techStack?: string;
  constraints?: string;
}

const LAYERS = ["unit", "component", "api", "contract", "e2e", "visual", "performance", "security"] as const;

export const testArchitect: AgentDefinition<ArchitectureInput, TestArchitecture> = {
  id: "test-architect",
  name: "Test Architect",
  role: "a test architect who decides where each kind of test lives and how the automation is structured",
  description: "Designs the test architecture: layers of the test pyramid, tooling, patterns, data, environments and CI stages.",
  instructions: `Design a test architecture for this feature.
Rules:
- Distribute the tests across layers (${LAYERS.join(", ")}). Shares are percentages and add up to exactly 100.
- Choose the shape that fits the architecture and say why in the first pattern: a pyramid for logic-heavy code,
  a honeycomb (most tests at the API/integration level) for services and APIs, a trophy for front ends.
- In every shape, test each behavior at the lowest layer that can catch the defect. Keep e2e at or below 30%.
- The UI automation framework is Playwright with TypeScript.
- Name the patterns (Page Object Model, fixtures, test data builders, API seeding...) and why.
- Describe test data strategy, environments, CI stages in run order, and a folder structure (as a tree).
Return JSON:
{"layers": [{"name": string, "purpose": string, "tooling": [string], "share": number}],
 "patterns": [string], "testData": string, "environments": [string], "ciStages": [string], "folderStructure": string}`,

  buildPrompt: (input) =>
    [
      section("Feature analysis", input.analysis),
      input.techStack ? section("Tech stack", input.techStack) : "",
      input.constraints ? section("Constraints", input.constraints) : "",
    ]
      .filter(Boolean)
      .join("\n\n"),

  parse(data) {
    const c = new Checker();
    const root = c.object(data, "architecture");
    const result: TestArchitecture = {
      layers: c.array(root, "layers", "architecture", { min: 2 }).map((l, i) => {
        const p = `layers[${i}]`;
        const o = c.object(l, p);
        return {
          name: c.oneOf(o, "name", p, LAYERS) as TestLayer["name"],
          purpose: c.string(o, "purpose", p),
          tooling: c.strings(o, "tooling", p, { min: 1 }),
          share: c.number(o, "share", p, 0, 100),
        };
      }),
      patterns: c.strings(root, "patterns", "architecture", { min: 1 }),
      testData: c.string(root, "testData", "architecture"),
      environments: c.strings(root, "environments", "architecture", { min: 1 }),
      ciStages: c.strings(root, "ciStages", "architecture", { min: 1 }),
      folderStructure: c.string(root, "folderStructure", "architecture"),
    };
    return c.done(result);
  },

  check(out) {
    const total = out.layers.reduce((sum, l) => sum + l.share, 0);
    const e2e = out.layers.filter((l) => l.name === "e2e").reduce((s, l) => s + l.share, 0);
    const lowest = out.layers.filter((l) => l.name === "unit" || l.name === "component" || l.name === "api");
    const lowShare = lowest.reduce((s, l) => s + l.share, 0);
    return [
      check("shares-add-up", total === 100, `Layer shares add up to ${total}% (expected 100%)`),
      check("pyramid-e2e", e2e <= 30, `E2E share is ${e2e}% (keep it at or below 30%)`, "warning"),
      check("pyramid-base", lowShare >= 50, `Unit/component/API share is ${lowShare}% (aim for 50% or more)`, "warning"),
      check(
        "playwright-present",
        out.layers.some((l) => l.tooling.some((t) => /playwright/i.test(t))),
        "Playwright is part of the tooling",
      ),
    ];
  },
};
