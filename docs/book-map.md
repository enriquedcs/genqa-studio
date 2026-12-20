# Book map (working outline)

Each chapter teaches one testing fundamental the way a senior tester does it, then shows the GenQA agent that does it, then asks you to judge the agent's work. Every chapter is hands-on: short, explained snippets in the text, longer code in an optional "Under the hood" section, and Chapter 9 is the first chapter where code is the topic. The code for each chapter is tagged `chNN` in this repo.

| Ch | Title | Fundamental | Code |
|---|---|---|---|
| **Part 1 — Foundations** | | | |
| 1 | Testing in the Age of GenAI | The seven testing principles, revisited | — |
| 2 | How an AI Testing Agent Thinks | Instructions, context, checks, retries and human gates; first short read-along snippet | `agents/static-tester.ts` (excerpt) |
| 3 | Meet GenQA Studio | Click-through tour of the web app with the mock model | `apps/web` (setup in Appendix A) |
| **Part 2 — Quality Starts in the Requirement** | | | |
| 4 | From Requirement to Testable Stories | User stories, Given/When/Then, risk analysis | `agents/requirements-analyst.ts` |
| 5 | Static Testing: Finding Bugs Before Code | Reviews, ambiguity, testability | `agents/static-tester.ts` |
| **Part 3 — Designing the Testing** | | | |
| 6 | Test Architecture: Choosing the Shape of Your Suite | Layers, the pyramid and its alternatives (trophy, honeycomb), tooling, patterns, environments, CI | `agents/test-architect.ts` |
| 7 | Risk-Based Test Planning | Scope, priorities, entry and exit criteria | `agents/test-planner.ts` |
| 8 | Test Design Techniques | EP, BVA, decision tables, state transitions, traceability | `agents/test-designer.ts` |
| **Part 4 — Automation and Feedback** | | | |
| 9 | Automation Fundamentals with Playwright | Page Objects, fixtures, locators, quality gates | `agents/automation-engineer.ts` |
| 10 | Reviewing Tests Like Code | Peer review, oracles, maintainability | `agents/peer-reviewer.ts` |
| 11 | Bug Reports That Get Fixed | Defect lifecycle, severity vs priority, triage | `agents/bug-reporter.ts` |
| **Part 5 — The Studio in Your Team** | | | |
| 12 | Running the Whole Crew | Orchestration, human gates, streaming | `src/orchestrator.ts`, `app/studio` |
| 13 | Choosing a Model | Cloud vs local, cost, privacy, evaluation | `src/llm/*` |
| 14 | The Tester You Become | Skills to keep, skills to grow | — |
| | Appendix A — Setup · Appendix B — Glossary · Appendix C — Prompt library | | |
