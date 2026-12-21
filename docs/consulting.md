# Using GenQA Studio in consulting engagements

The engine is public (MIT). Client work is private. Keep them apart:

```mermaid
flowchart LR
    PUB["genqa-studio (public)<br/>engine, agents, web studio"] -- git submodule, pinned tag --> C1["client-acme-qa (private)"]
    PUB -- git submodule, pinned tag --> C2["client-beta-qa (private)"]
    C1 --> R1["out/: report.md, artifacts.json, Playwright code"]
```

## Start a new engagement
```bash
cp -r templates/client-workspace ../client-acme-qa
cd ../client-acme-qa
git init -b main
git submodule add https://github.com/enriquedcs/genqa-studio.git genqa-studio
git -C genqa-studio checkout v0.1.0     # pin a release so results are reproducible
cp .env.example .env                    # choose the model the client allows
```
Create the GitHub repo as **private**, then fill `context.md` and add requirements.

## Run
```bash
./run.sh requirements/login.md                      # full lifecycle
./run.sh requirements/login.md failures/run-42.json # plus bug reports
```
Each run writes `out/<feature>/report.md` (share it after you review it), `artifacts.json` and `playwright/`.

## The web studio for workshops
`npm run dev` inside `genqa-studio` opens the studio. With `GENQA_PROVIDER=mock` it is a safe demo for workshops; with a real model it works on the client's own requirements.

## Improvements made for a client
Generic improvements (a new check, a better prompt) go back to the public repo as a pull request, without client data. Client-specific rules live in the client's `context.md`.

## Keeping costs low with clients

- Start every engagement on the mock or a local model to set up the workspace; switch to a paid model only for the real runs.
- Leave the cache on (`GENQA_CACHE=on`, the default): re-running a stage while you iterate with the client costs nothing.
- Use step by step in the Studio: approved stages are reused, never paid twice.
- Route models per agent with `GENQA_MODEL_<AGENT_ID>`: a cheaper model for structured agents, a stronger one where judgment matters.
- Every result card shows its tokens, and the Studio shows the total: use it to quote the cost of a run to the client.
