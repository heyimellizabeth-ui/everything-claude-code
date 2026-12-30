---
name: rea-video-breakdown
description: Call the separately installed rea-video skill before remake or edit work on an existing video. Produce a shot-level VIDEO.md breakdown, then hand off to ECC video skills for the rebuild.
origin: ECC
---

# rea-video Breakdown

rea-video is a sibling tool that reverse-engineers an existing video shot by shot and writes `VIDEO.md`. This wrapper only says when to call it. It does not copy rea-video, its models, or its CLI into ECC `skills/`.

Install rea-video from its own repo when you need it (Python 3.10+, ffmpeg). Invoke the installed `rea-video` skill or `rea-video decompose`. Work only on material you have the rights to inspect and remake.

## When to Use

Call rea-video before remake or edit work on an existing video:

- The user asks how a clip was made, or to remake, restyle, or rebuild it
- You need shot cuts, captions, audio stems, or a remake plan before editing
- The next step is `video-editing`, `remotion-video-creation`, or `manim-video` and you first need the structure of the source

Read `VIDEO.md` in layers. Use the shot timeline before opening per-shot files. After the breakdown, rebuild with ECC video skills using footage, prompts, and assets you have rights to.

## When Not to Use

Skip rea-video when there is no source video to break down:

- Generating a new video from a prompt with `fal-ai-media`
- Writing a Manim explainer or a Remotion composition from a spec you already have
- Cutting footage the user already described, when no remake or structure question is in play
- Unauthorized copies, other people's likeness, or republishing someone else's footage

Do not treat rea-video as the editor. It explains the source; ECC video skills do the rebuild.

## Related Skills

- `video-editing` — cut and structure real footage after the breakdown
- `remotion-video-creation` — rebuild code-driven shots
- `manim-video` — rebuild mathematical explainers
