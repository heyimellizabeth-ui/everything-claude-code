---
name: studio-dashboard
description: Start the visual design dashboard in the browser, with the studio controls beside a live multi-page preview, the live review gate and the vault component library.
argument-hint: "[--project <dir>] [--library <dir>] [--sites <dir>] [--port 4477]"
origin: ECC
---

# Studio Dashboard

A local web page for the unified design system. You change the preset, fonts, accent, theme or dials
and a real four-page sample site (Home, About, Services, Contact) updates at once, at phone, tablet
or desktop width. The review gate runs live and marks problems on the page itself. The Components
view shows every note in the vault's `Webdev Component Library` folder, rendered with the current
tokens. **Save MASTER.md** writes `design-system/MASTER.md` into the project.

Pages are built from blocks (Hero, Cards, Text, Steps, Table, Contact form, Call to action, Image
slot), each tied to a library component. Press **Edit page** to type straight onto the site, drag
blocks in from the Blocks panel, drag them by their handle to reorder, and change a block's layout
and text in the panel. **Undo** steps back. **Save page layouts** writes
`design-system/pages.json`; **Export the 4 pages as HTML** writes `design-system/preview/`.

The Motion dial shows its effect: 1 and 2 are static, 3 to 5 fade sections in, 6 to 8 slide them
up with cards following, 9 and 10 play a longer staggered sequence (rule M10). It replays when the
dial or the page changes, or on **Replay motion**. Reduced-motion settings keep only short fades.

**What you are building** has a **Custom** option for projects outside the presets: describe what
it is and who it is for, and the design read uses your words.

## When to Use

- Picking or adjusting a project's look before building, when you want to see the effect.
- Checking how the accent and fonts work across pages and screen widths.
- Browsing the component library with the project's tokens applied.

The ◐ Design Studio pane in the chat stays for quick changes; this dashboard is the visual version.

## How It Works

1. Find the studio-kit root and the component library:

   ```bash
   KIT_ROOT="$(node -e "var p=require('path'),f=require('fs'),h=p.join(require('os').homedir(),'.claude'),c=[process.env.CLAUDE_PLUGIN_ROOT,p.join(process.cwd(),'plugins','studio-kit'),h];for(var b of [p.join(h,'plugins','marketplaces'),p.join(h,'plugins','cache')])try{for(var o of f.readdirSync(b)){c.push(p.join(b,o,'plugins','studio-kit'));try{for(var v of f.readdirSync(p.join(b,o,'studio-kit')))c.push(p.join(b,o,'studio-kit',v))}catch(x){}}}catch(x){}console.log(c.find(d=>d&&f.existsSync(p.join(d,'scripts','design-gate.js')))||'.')")"
   LIB="${STUDIO_LIBRARY:-$(find ~/Desktop ~/Documents -maxdepth 3 -type d -name 'Webdev Component Library' 2>/dev/null | head -1)}"
   ```

2. Start the server in the background, with the current folder as the project unless the user
   named another one:

   ```bash
   node "$KIT_ROOT/dashboard/server.js" --project "${PROJECT:-$PWD}" ${LIB:+--library} ${LIB:+"$LIB"} $ARGUMENTS
   ```

   Keep `--library` and the path as two separate words: the vault path has spaces, and in zsh a
   single `${LIB:+--library "$LIB"}` arrives as one argument and the server refuses it.

   It prints `Design dashboard: http://127.0.0.1:4477`. It listens on this computer only.

3. Tell the user to open that address. In VS Code: Command Palette, **Simple Browser: Show**, paste
   the address, then drag the tab beside the Claude Code panel. Any browser works too.

4. When they are done, stop the background server.

The Theme control has Light, Dark, Dim and High contrast, plus **From my sites**: themes read from
the vault's `Webdev Site Library` notes (written by the `site-library` skill). It finds that folder
next to the library; pass `--sites <folder>` to use another one.

If no library folder was found, the Components view says so. Set `STUDIO_LIBRARY` to the folder, or
pass `--library`.

## Examples

```text
/studio-dashboard
/studio-dashboard --project ~/Sites/kroon-liften
/studio-dashboard --port 4500
```

## Rules

- Saving only writes inside the project's `design-system/` folder: MASTER.md, pages.json and preview/.
- The dashboard follows the same rules as the chains: the review gate is advisory here, and
  `/design-gate` still decides before anything ships.
- The house purple accent passes the AI-slop check under rule C10.
