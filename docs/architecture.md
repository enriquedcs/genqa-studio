# Architecture

GenQA Studio has two parts:

- **`packages/core`**: the multi-agent engine. No runtime dependencies. Eight agents, an orchestrator, a vendor-neutral model layer and the code checks.
- **`apps/web`**: a Next.js app with one page per module, a Studio that runs the whole crew and streams its progress, and an HTTP API.

## The crew and the artifacts they hand to each other

```mermaid
flowchart LR
    REQ[/"Raw requirement"/] --> RA["📋 Requirements Analyst<br/><small>stories · criteria · risks</small>"]
    RA --> ST["🔍 Static Tester<br/><small>ambiguity · gaps</small>"]
    RA --> TA["🏛️ Test Architect<br/><small>pyramid · tooling · CI</small>"]
    ST --> TP
    TA --> TP["🗺️ Test Planner<br/><small>risk priorities · exit criteria</small>"]
    TP --> TD["🧪 Test Designer<br/><small>techniques · traceability</small>"]
    TD --> AE["🤖 Automation Engineer<br/><small>Playwright + TS</small>"]
    TD --> PR
    AE --> PR["🧐 Peer Reviewer<br/><small>code has the last word</small>"]
    CI[/"Failed CI run"/] --> BR["🐞 Bug Reporter<br/><small>classify · reproduce</small>"]
    PR --> H{{"👤 Test lead approves"}}
    BR --> H
```

## Anatomy of one agent

```mermaid
flowchart TB
    IN["Previous artifacts"] --> P["buildPrompt()"]
    P --> M["LLMProvider.complete()<br/>Claude · GPT · Ollama · Mock"]
    M --> J["extractJson()"]
    J --> V{"parse()<br/>shape valid?"}
    V -- no --> R["Ask again with the<br/>validation errors"] --> M
    V -- yes --> F["finalize()<br/>code adds facts"]
    F --> C["check()<br/>deterministic rules"]
    C --> OUT["AgentRun: output + checks"]
```

Every agent is an `AgentDefinition` (see `packages/core/src/agent.ts`):

| Part | What it does | Example |
|---|---|---|
| `instructions` | Role and rules, including the JSON shape | "Use boundary-value wherever the rules mention limits" |
| `buildPrompt` | Turns earlier artifacts into the prompt | Analysis + plan → Test Designer |
| `parse` | Validates the shape; a failure triggers a retry | Missing `storyRefs` |
| `finalize` | Code adds what code does best | Static Tester adds vague words; Bug Reporter adds log evidence |
| `check` | Rules the model cannot talk its way around | Every story has a test case; no `waitForTimeout` |

## Principle

**The model proposes, code checks, the human decides.** Checks never silently fix the output; they are shown next to it so the test lead can decide.
