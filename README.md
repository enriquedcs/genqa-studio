# GenQA Studio

**The software testing lifecycle, run by a crew of AI agents and approved by a human.**

From a raw requirement to user stories, static review, test architecture, a risk-based test plan, test cases, Playwright code, peer review and bug reports — each step done by a specialized agent, checked by code, and approved by you.

> Companion code for the book **GenQA Fundamentals: Software Testing Essentials with AI Agents** by Enrique A. De Coss.

```mermaid
flowchart LR
    A[📋 Requirements] --> B[🔍 Static testing] --> C[🏛️ Test architecture] --> D[🗺️ Test plan]
    D --> E[🧪 Test cases] --> F[🤖 Automation] --> G[🧐 Peer review] --> H{{👤 You sign off}}
    X[/Failed CI run/] --> I[🐞 Bug report] --> H
```

## Modules

| Module | Agent | Testing fundamental | Output |
|---|---|---|---|
| Requirements | Requirements Analyst | Requirements analysis | User stories, Given/When/Then criteria, business rules, risk map |
| Static Testing | Static Tester | Static testing | Ambiguities, gaps, contradictions, testability score |
| Test Architecture | Test Architect | Test architecture | Test pyramid, tooling, patterns, data, environments, CI stages |
| Test Plan | Test Planner | Test planning | Risk-based plan, entry and exit criteria, roles |
| Test Cases | Test Designer | Test design techniques | Traceable cases (EP, BVA, decision tables, state transitions) |
| Automation | Automation Engineer | Test automation | Playwright + TypeScript, Page Objects, fixtures, quality gates |
| Peer Review | Peer Reviewer | Reviews | Findings and a verdict; blockers found by code always request changes |
| Bug Reporter | Bug Reporter | Defect management | Classified, reproducible bug report with evidence |

## Quick start

```bash
git clone https://github.com/enriquedcs/genqa-studio.git
cd genqa-studio
npm install
cp .env.example .env.local   # GENQA_PROVIDER=mock works without any API key
npm run dev                  # http://localhost:3000
```

Use a real model by changing `.env.local` (copy it to `apps/web/.env.local` for the web app):

| Provider | Settings |
|---|---|
| Mock (default) | `GENQA_PROVIDER=mock` |
| Claude | `GENQA_PROVIDER=anthropic`, `ANTHROPIC_API_KEY=...` |
| OpenAI or any compatible API | `GENQA_PROVIDER=openai`, `OPENAI_API_KEY=...`, optional `OPENAI_BASE_URL` |
| Local model | `GENQA_PROVIDER=ollama`, `GENQA_MODEL=qwen2.5-coder:7b` |

### Keeping costs low

GenQA Studio is built to spend as few tokens as possible with a paid model:

- **Cache (on by default).** The same question to the same model is answered from memory at no cost, so re-running a module or a stage you already ran is free. Turn it off with `GENQA_CACHE=off`.
- **Step by step reuses approved work.** Earlier agents are never run again after you approve them.
- **Compact prompts.** Artifacts travel as compact JSON (about 15% fewer input tokens for the whole crew on the login example).
- **A model per agent.** Give simple, structured agents a cheaper model and keep a stronger one where judgment matters, e.g. `GENQA_MODEL_STATIC_TESTER=<cheaper model>` (any agent: `GENQA_MODEL_<AGENT_ID>` in upper case with `_`).
- **Comparing models?** Turn the cache off (`GENQA_CACHE=off`) so every run really asks the model; the terminal prints the provider, model and cache on its first line.
- **Local models cost nothing.** `GENQA_PROVIDER=ollama` keeps every token, and every requirement, on your machine.
- **You can see the spend.** Every result card shows its tokens (or `cached · 0 tokens`), and the Studio shows the running total.

### One-page test plan

Open **One-page plan** (`/plan`), give the base only you know (project, release, dates, who approves, what you will test, notes), and the crew drafts a risk-based plan that fits on one page. Review it, tick the approval box, and export it as **Word (.docx)**, **PDF** (print, then Save as PDF) or **Markdown**. Open questions and every static finding are listed, so none gets lost.

### From the terminal

```bash
npm run pipeline -- ../../examples/requirements/login.md --out ./out
# stop after every agent and approve its work before the next one runs:
# npm run pipeline -- ../../examples/requirements/login.md --gate
# with client context and failed CI runs:
# npm run pipeline -- req.md --context context.md --failures failures.json --stop-after test-designer
```

Writes `report.md`, every artifact to `packages/core/out/artifacts.json` and the generated Playwright suite to `packages/core/out/playwright/`.

### From code

```ts
import { Orchestrator, createProvider } from "@genqa/core";

const result = await new Orchestrator(createProvider(), {
  approve: (agentId, run) => run.checks.every((c) => c.passed || c.severity === "warning"),
}).run({ requirement: "Users log in with email and password..." });
```

### HTTP API

| Endpoint | Body | Returns |
|---|---|---|
| `POST /api/agents/:agentId` | `{ "requirement": "..." }` or, for `bug-reporter`, `{ "failure": { "testTitle", "error", "log" } }` | The agent's run and the runs it built on |
| `POST /api/pipeline` | `{ "requirement", "techStack?", "failures?" }` | NDJSON stream of pipeline events |

## Tests

```bash
npm test          # unit tests of the agents and the orchestrator (mock provider)
npm run test:e2e  # Playwright tests of the studio itself
```

## Project layout

```
packages/core/          multi-agent engine (no runtime dependencies)
  src/agents/           one file per agent
  src/llm/              Anthropic, OpenAI, Ollama and Mock providers
  src/orchestrator.ts   runs the lifecycle and emits events
apps/web/               Next.js studio and API
  app/modules/[module]  one page per module
  app/studio            the whole crew, streamed
  e2e/                  Playwright tests of the studio
examples/requirements/  sample requirements
docs/                   architecture and the chapter-by-chapter map
```

See [docs/architecture.md](docs/architecture.md) for how an agent works, [docs/book-map.md](docs/book-map.md) for the chapter each part belongs to, and [docs/consulting.md](docs/consulting.md) to use it with clients (one private workspace per client).

## License

MIT © Enrique A. De Coss. Happy Bug Hunting!
