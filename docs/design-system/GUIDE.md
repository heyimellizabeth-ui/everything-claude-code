# Design system guide

One page on how to use the unified design system day to day.

## The parts

| Part | Where | What it does |
|---|---|---|
| Skill | `skills/unified-design-system/` | The 7 steps every design task follows, with the rules, presets and review checklist in `references/` |
| Project files | `design-system/` in each project | `MASTER.md` (tokens and Never list), `pages/<page>.md` (per-page overrides) and `PREFERENCES.md` (what you liked or rejected) |
| Chains | `/c1` to `/c5`, `/studio-build` | Build a site or app. Every chain reads MASTER.md and PREFERENCES.md first and ends with `/design-gate` |
| Design Studio mod | `plugins/design-studio/` | The pane beside the chat: Studio, Capabilities, Chains, Preferences, Health and Edit |
| Capabilities file | `docs/capabilities.json` | Everything across the 13 catalogued repos, with group, `designStatus` and `useWhen` |

## Catalog

The catalog lists this repo and 12 siblings. Sibling trees stay in their own repos. ECC and studio-kit invoke them; they are not copied into `skills/`. Each sibling entry keeps GitHub `heyimellizabeth-ui/<repo>` and the Origin mirror `heyimliz/<repo>`.

| Repo | Group | Use when |
|---|---|---|
| `everything-claude-code` | general, design, web chains, RECC | Workflow, studio-kit, design-studio, and the rest of this install |
| `ui-ux-pro-max-skill` | design | Style, palette, font and UX search before MASTER.md |
| `taste-skill` | design | Presets and taste rules after ui-ux-pro-max |
| `astryx` | design | React 19 components themed from MASTER.md |
| `modern-web-guidance` | design | Platform checks before writing HTML, CSS or client JS, and again in review |
| `hallmark` | design | Floor and Reflex gate. `/design-gate` already calls it |
| `agent-browser` | browser | Live browser QA of the running page |
| `rea` | RECC | Authorized reverse engineering through RECC |
| `obsidian-skills` | memory | Vault markdown, Bases, Canvas and CLI when a vault path is present |
| `graphify` | memory | Query the local codebase graph before a large refactor |
| `ponytail` | research | Optional reuse-first review. Do not load it as a second always-on ruleset |
| `ANT-skills` | research, design, media, browser | `docx`, `pdf`, `pptx` and `xlsx`. Leave `frontend-design`, `webapp-testing` and `skill-creator` unused |
| `rea-video` | media | Shot-level `VIDEO.md` before remake, edit or ECC video rebuild work |

Each catalogued sibling entry has `designStatus` (`core`, `module`, `separate` or `retire`) and `useWhen`. Read those fields before loading a sibling. The published Design Studio page reads this file. The chat pane lists commands and skills loaded in the session.

A design task goes ui-ux-pro-max → MASTER.md → Astryx or the existing stack → Hallmark / `/design-gate` → agent-browser. Load one specialist at a time.

## Start a project

1. Open Design Studio, pick a preset, kind and accent, and press **Save MASTER.md**. For a Design Studio brand config, `/studio-build` writes it for you.
2. Check the **Health** view. Fix anything marked Fail before running a chain.
3. Pick a chain in the **Chains** view: `/c1` for a new site, `/c2` for a page, `/c3` to polish, `/c4` to ship, `/c5` for upkeep.

## Change something

- **A token or rule for one project:** edit that project's `design-system/MASTER.md`. Chains read it on the next run.
- **A default in the studio** (preset text, chain steps, prompt wording): use the **Edit** view. Clear a box to go back to the default.
- **A rule for every project:** edit `skills/unified-design-system/references/rules.md`, and note the source under the rule.

## Teach it your taste

Say what you like or reject while you work, or add it in the **Preferences** view. Each entry goes into `design-system/PREFERENCES.md` as `always`, `never` or `prefer`. When the same rule shows up three times, Health and Preferences say it is ready, and Claude moves it into MASTER.md.

## Keep it current

- `npm run capabilities:write` rescans this repo and keeps sibling entries already in the file. CI has no sibling checkouts, so that is the default rebuild.
- To refresh a sibling, pass its checkout: `npm run capabilities:write -- --repo hallmark=../hallmark --repo ponytail=../ponytail --repo obsidian-skills=../obsidian-skills --repo graphify=../graphify --repo ANT-skills=../ANT-skills --repo rea-video=../rea-video`. The original siblings use the same `--repo name=path` form: `agent-browser`, `astryx`, `modern-web-guidance`, `rea`, `taste-skill`, `ui-ux-pro-max-skill`.
- Hand-filled `designStatus` and `useWhen` are kept across runs. After a rebuild, fill them on any new sibling entry.
- `npm run capabilities:check` fails when the file is stale. It runs in `npm test`, so CI catches drift.
- `node scripts/design-gate.js --json` reports `skipped: true` when Hallmark isn't installed. The checklist gate still runs.

## Retired

`design-system`, `motion-ui`, `site-init`, `taste-skill-v1`, `gpt-tasteskill`, `slides` and `create-theme` are replaced by this system. Health warns if an old copy is still installed.
