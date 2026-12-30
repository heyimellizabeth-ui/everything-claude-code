---
name: hallmark-render-gate
description: Call Hallmark as the render gate already used by design-gate. Use it to lint and, when named, to build or redesign a page. Do not copy Hallmark into studio-kit or ECC skills.
origin: ECC
---

# Hallmark Render Gate

Hallmark is a separately installed design skill. studio-kit already runs its linter through `/design-gate` and `scripts/lib/hallmark.js`. This wrapper only says when to call Hallmark. It does not vendor Hallmark, `sloplint`, themes, or photo lists.

Install Hallmark with `npx skills add nutlope/hallmark -g` when the machine does not already have it. `/design-gate` looks in `HALLMARK_SKILL_DIR`, then `~/.claude/skills/hallmark`, then `~/.agents/skills/hallmark`.

## When to Use

Call Hallmark as the render gate on UI that will ship:

- After a page, component, or site change, run `/design-gate` so Hallmark's Floor is checked
- Before a release, add `--render --require-render` so the browser checks at eight widths actually ran
- Around a redesign, use `/design-gate --before` and later `--kept`
- When the user names a Hallmark build, redesign, or audit: `/hallmark`, `/hallmark redesign`, `/hallmark audit`

Report the gate summary as printed, including whether the render tier ran. A `SKIPPED` result means Hallmark is missing; say that no design check ran.

## When Not to Use

Skip Hallmark when it is the wrong surface:

- The task has no visible UI
- Design direction is still open — start with `unified-design-system` and `MASTER.md`
- Hallmark is not installed and the user did not ask to install it — use the review checklist, and do not report a pass
- You would copy Hallmark files into `skills/` or `plugins/studio-kit/skills/`
- A URL-only check is not enough — pass the source path as well so tokens and copy rules are linted

Hallmark is the Floor and Reflex gate. It does not replace Astryx, `agent-browser` proof, or MASTER.md tokens.

## Related Skills

- `design-gate` — studio-kit command that runs the Hallmark linter
- `unified-design-system` — design direction, tokens, and review order
- `chelp` — web chains that call `/hallmark` and `/design-gate`
