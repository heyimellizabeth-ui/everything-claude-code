# Conflict and License Gates

This note records how ECC should coexist with connected sibling tools. Sibling
repos stay independent: pin a version, invoke their CLI, MCP, or plugin, and
keep their source out of this tree.

Audit date: 2026-12-30. Hook graphs and license files were read from the
connected GitHub forks under `heyimellizabeth-ui/` and from this checkout.
This is engineering guidance, not legal advice.

## One automatic memory writer

Enable at most one automatic memory writer in a session.

An automatic memory writer is a hook path that records tool observations,
session summaries, or learned patterns without a user command. ECC already
ships that path. claude-mem ships a second one. Running both duplicates
observation I/O, injects two prior-context blobs at session start, and writes
two summaries on Stop.

**Default writer: ECC continuous-learning and session persistence.**

| Writer | When it runs | What it writes |
|---|---|---|
| ECC | Default ECC install | Tool observations, session summaries, learned skills / instincts |
| claude-mem | Optional, only after ECC writers are off | Observation store, compressed session context |
| Ponytail | Optional review pass | Mode state and an optional task ledger, not session memory |

Leave claude-mem off unless you first disable the ECC writer hooks listed
below. Do not treat Ponytail as a memory store.

## Hook overlap

### ECC session and memory hooks

Production graph: [`hooks/hooks.json`](../hooks/hooks.json). Lifecycle contract:
[`hooks/memory-persistence/`](../hooks/memory-persistence/README.md).

| Event | ECC hook | Role |
|---|---|---|
| `SessionStart` | `session:start` | Load bounded prior context |
| `PreToolUse` `*` | `pre:observe:continuous-learning` | Record tool intent |
| `PostToolUse` `*` | `post:observe:continuous-learning` | Record tool results |
| `PostToolUse` `*` | `post:session-activity-tracker` | Session metrics |
| `PreCompact` | `pre:compact` | Save state before compaction |
| `Stop` | `stop:session-end` | Persist session summary |
| `Stop` | `stop:evaluate-session` | Extract learned patterns |
| `SessionEnd` | `session:end:marker` | Lifecycle marker |

Cursor adapters in [`.cursor/hooks/`](../.cursor/hooks/) call the same ECC
scripts. Disable ECC writers with `ECC_DISABLED_HOOKS` using the ids above,
for example:

```bash
export ECC_DISABLED_HOOKS="pre:observe:continuous-learning,post:observe:continuous-learning,stop:session-end,stop:evaluate-session"
```

Also set `ECC_SESSION_START_CONTEXT=off` when another tool should own the
SessionStart context injection.

### claude-mem

Connected fork: `heyimellizabeth-ui/claude-mem` (Apache-2.0). Claude Code graph
read from `plugin/hooks/hooks.json` at plugin version 13.3.0. Cursor graph
read from `cursor-hooks/hooks.json`.

| Event | claude-mem behavior | Overlaps ECC |
|---|---|---|
| `SessionStart` | Start worker; inject compressed memory context | `session:start` context load |
| `UserPromptSubmit` | Initialize session | ECC has no matching hook |
| `PreToolUse` `Read` | Attach file context | Extra read-path work |
| `PostToolUse` `*` | Save observation | `post:observe:continuous-learning` and activity tracking |
| `Stop` | Summarize session | `stop:session-end` and `stop:evaluate-session` |
| Cursor `beforeSubmitPrompt` | Session init and context inject | Cursor prompt path |
| Cursor `afterMCPExecution` / `afterShellExecution` / `afterFileEdit` | Save observation | ECC Cursor adapters |
| Cursor `stop` | Session summary | ECC Cursor `stop` adapter |

claude-mem's repo-local `.claude/hooks/session-start.sh` only prepares a remote
dev container. The memory conflict is the plugin hook graph.

**Gate:** keep claude-mem uninstalled, or disable the ECC writer hooks above
before enabling it. Do not vendor claude-mem into this repo.

### Ponytail

Connected fork: `heyimellizabeth-ui/ponytail` (MIT, Copyright (c) 2026
DietrichGebert). Claude/Codex graph: `hooks/claude-codex-hooks.json`. Cursor
graph: `hooks/cursor-hooks.json`. Plugin manifest also loads
`hooks/claude-band.json`.

| Event | Ponytail behavior | Overlaps ECC |
|---|---|---|
| `SessionStart` | Inject Ponytail ruleset for the active mode | Same lifecycle event as ECC `session:start` |
| `UserPromptSubmit` | Track `/ponytail` mode changes | Same event as claude-mem session-init |
| `SubagentStart` | Inject ruleset into subagents | ECC does not use this event in `hooks/hooks.json` |
| Cursor `sessionStart` / `beforeSubmitPrompt` | Same mode injection | Cursor hook file merge |
| Band module | Optional task ledger after turns | Separate from session memory |

Ponytail does not record tool observations or learned skills. Its overlap is
lifecycle timing and context injection: a session can receive ECC prior
context, claude-mem memory, and a Ponytail ruleset on the same start.

**Gate:** install Ponytail as an optional plugin. Keep ECC rules as the
always-on coding posture. Use Ponytail as a review pass. Leave the task
ledger local unless you intend to send rows to a webhook. Do not copy
Ponytail skills or hooks into this repo.

### Combined session

Safe combinations:

1. ECC writers on, claude-mem off, Ponytail optional.
2. ECC writers off, claude-mem on, Ponytail optional.

Unsafe combination: ECC writers on and claude-mem on.

## License boundaries

Keep these sources out of the MIT ECC tree unless the note below says
otherwise. Invoke them from their own repos.

| Source | License found | ECC boundary |
|---|---|---|
| This repo | MIT | Control plane. Do not relicense it by vendoring copyleft runtimes. |
| `andrej-karpathy-skills` | No `LICENSE` file; GitHub reports no detected license | Ideas already live in [`CLAUDE.md`](../CLAUDE.md). Do not copy further fork text (`CLAUDE.md`, `CURSOR.md`, `EXAMPLES.md`, or skill files) into this repo. Keep the fork as reference. |
| `free-claude-code` | AGPL-3.0-only (`SPDX-License-Identifier: AGPL-3.0-only`) | Do not vendor, wrap, or ship it from this MIT tree. A local optional runtime is a separate license choice outside ECC. |
| Hallmark | MIT, Copyright (c) 2026 Hallmark contributors | Keep MIT attribution whenever Hallmark is named or invoked. studio-kit already calls Hallmark through scripts and `/design-gate`. Do not copy Hallmark skill or linter source into this repo. |
| modern-web-guidance | Apache-2.0 code; guide text under `guides/` is CC-BY 4.0 | Keep the CC-BY credit already recorded in [`plugins/studio-kit/skills/unified-design-system/references/sources.md`](../plugins/studio-kit/skills/unified-design-system/references/sources.md). Paraphrase guide text; do not paste it at length. |
| claude-mem | Apache-2.0 | Optional plugin. If files are ever copied, keep the Apache-2.0 license and NOTICE. The default is to invoke the plugin, not copy it. |
| Ponytail | MIT | Optional plugin. Keep the copyright notice if files are copied. The default is to invoke the plugin. |

## Authorized targets and remake rights

REA, craft-anything, and rea-video are for authorized targets only.

- **REA** (MIT) plus RECC: use on software you own or are allowed to inspect.
  Record the basis with `re-scope-and-legality`. Stop on credential theft,
  DRM or licence circumvention, malware, or attacks on systems the user does
  not control. See [`docs/RECC.md`](RECC.md).
- **craft-anything** (MIT OR Apache-2.0): optional clean-room workbench for
  software you own or are allowed to examine. Keep REA + RECC as the ECC
  reverse-engineering path. Rebuilds describe layout, style, and behavior;
  copy logos, photos, or text only with ownership or permission.
- **rea-video** (Apache-2.0): shot-level breakdown of videos you are allowed
  to study. Remakes use material you have rights to. Footage, music,
  characters, and likeness from someone else's video stay out of the remake
  unless you hold those rights.

Public availability of a binary, site, or video is not authorization.

## Related

- [`docs/capability-surface-selection.md`](capability-surface-selection.md) — where a capability belongs
- [`docs/SKILL-PLACEMENT-POLICY.md`](SKILL-PLACEMENT-POLICY.md) — imported skills stay out of shipped `skills/`
- [`hooks/README.md`](../hooks/README.md) — ECC hook install and disable flags
- [`docs/RECC.md`](RECC.md) — REA scope
