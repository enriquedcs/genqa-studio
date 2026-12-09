# QA workspace: <CLIENT NAME>

Private repository for one client engagement. It uses the public
[GenQA Studio](https://github.com/enriquedcs/genqa-studio) engine and keeps every
client document and result here, never in the public repo.

## Layout
```
context.md          product, domain, stack, glossary, constraints (given to the agents)
requirements/       one .md per feature or ticket
failures/           failed CI runs as JSON, for the Bug Reporter
out/<feature>/      generated artifacts, report.md and Playwright code (review before sharing)
genqa-studio/       the engine, as a git submodule pinned to a release tag
```

## Run
```bash
git submodule update --init
cd genqa-studio && npm install && cd ..
./run.sh requirements/login.md
```

## Confidentiality
- Client data stays in this private repo.
- For confidential requirements use a local model: `GENQA_PROVIDER=ollama` in `.env` (nothing leaves the machine), or a provider the client has approved.
- Every artifact is a draft: AI drafts, code verifies, you sign off before anything reaches the client.
