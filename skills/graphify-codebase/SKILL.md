---
name: graphify-codebase
description: Call the separately installed Graphify CLI or skill before large work in an unfamiliar repository. Query the local knowledge graph instead of copying Graphify into ECC.
origin: ECC
---

# Graphify Codebase Graph

Graphify is a sibling tool. This skill only says when to call it. It does not vendor Graphify source, prompts, or `graphify-out/` artifacts.

Install Graphify from its own package when you need it (`uv tool install graphifyy`, then `graphify install`). Invoke `/graphify .` or the `graphify` CLI. Do not copy the Graphify tree into `skills/`.

## When to Use

Call Graphify before large work in a repository you do not already know:

- First session in an unfamiliar or large codebase
- A refactor, onboarding pass, or architecture question that spans many files
- Tracing how two symbols, modules, or documents connect
- Building `graphify-out/graph.json` so later questions can query the graph

Typical commands after the graph exists:

```bash
graphify query "how does auth reach the database"
graphify path "FastAPI" "ModelField"
graphify explain "APIRouter"
```

Read `graphify-out/GRAPH_REPORT.md` for the highlights. Treat `EXTRACTED` edges as source facts and `INFERRED` edges as Graphify's resolution.

## When Not to Use

Skip Graphify when a smaller ECC surface already answers the question:

- A single-file edit, a known function, or a narrow bug
- `codebase-onboarding` is enough for a small repo
- The graph would be built only to grep one string
- Graphify is not installed and the task can finish with Glob, Grep, and Read

Do not treat Graphify as a vector store, a memory vault, or a replacement for reading the files you will change.

## Related Skills

- `codebase-onboarding` — structured first look at a new repo
- `search-first` — research existing tools before writing code
