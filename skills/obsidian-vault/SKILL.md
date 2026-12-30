---
name: obsidian-vault
description: Call the separately installed Obsidian skills only when a vault path is present. Use them for vault Markdown, Bases, Canvas, and CLI work, and keep ECC knowledge-ops for non-vault memory.
origin: ECC
---

# Obsidian Vault Skills

Obsidian skills live in the sibling `obsidian-skills` plugin. This wrapper only decides when to call them. It does not copy `obsidian-markdown`, `obsidian-bases`, `json-canvas`, `obsidian-cli`, or the other vault skills into ECC `skills/`.

A vault path is present when one of these is true:

- The user names a vault directory
- A directory with a `.obsidian/` folder is in scope
- `STUDIO_LIBRARY` points at a vault folder such as `Webdev Component Library`

Install the Obsidian skills from their own plugin when you need them. Read the installed skill before editing vault files.

## When to Use

Call the Obsidian skills when the vault path is present and the task touches vault content:

| Need | Call |
|---|---|
| Wikilinks, embeds, callouts, properties | `obsidian-markdown` |
| `.base` views, filters, formulas | `obsidian-bases` |
| `.canvas` nodes and edges | `json-canvas` |
| Vault commands, plugins, themes | `obsidian-cli` |
| Headless sync or publish | `obsidian-headless` |

Studio-kit already reads vault component notes through `STUDIO_LIBRARY`. Use the Obsidian skills when you must create or edit those notes, not when you only need to display them.

## When Not to Use

Skip the Obsidian skills when there is no vault path:

- The user did not name a vault and no `.obsidian/` folder or `STUDIO_LIBRARY` path exists
- The work is repo-owned code, GitHub issues, or ECC `knowledge-ops` memory
- The task is a plain Markdown file outside a vault
- You would copy vault notes into the product repo as a second source of truth

Do not load every Obsidian skill for a task that only needs one file type.

## Related Skills

- `knowledge-ops` — ECC knowledge layers outside a vault
- `continuous-learning-v2` — project instincts, not vault notes
