# Design dashboard

A local web page for the unified design system: controls on the left, a live four-page sample site
on the right, the review gate marking problems on the page, and the vault component library.

```bash
node plugins/studio-kit/dashboard/server.js --project <site folder> --library "<vault>/Webdev Component Library"
```

Then open `http://127.0.0.1:4477`. In Claude Code, `/studio-dashboard` does this for you.

| File | What it does |
| --- | --- |
| `server.js` | Node server, no dependencies. Serves the page, `/api/state` (project and library) and `POST /api/master` (writes `design-system/MASTER.md`). `POST /api/pages` (`pages.json`) and `POST /api/export` (`preview/*.html`). Listens on 127.0.0.1 only and refuses cross-origin saves. |
| `astryx-blocks.js` | Astryx Storybook components as page blocks, mapped onto the Studio theme. Data in `astryx-snapshot.js` (generated). |
| `site.js` | The page blocks (each tied to a library component), the sample site in view and edit mode, motion levels, HTML export and the component previews. |
| `engine/` | The studio engine, copied from `prototypes/design-studio-lab/engine`. A test keeps the copies identical. |
| `public/` | The page, its styles and the browser code. `server.js` bundles the browser code with the engine on each request, so there is no build step. |

The Components view re-reads the library every 3 seconds, so an edit in Obsidian shows up on its own.
In Studio, open **Page blocks** and drag a component onto the page, or select it to append it.
You can also use **Add to** from the Components view. Use **Save page layouts** to store the
placements in `design-system/pages.json` and **Export the 4 pages as HTML** to render them into
`design-system/preview/`. The cookie banner shows example choices for the design preview.

**Astryx components.** Under **Page blocks**, the **Astryx components** list holds real Astryx
components (Button, Card, Banner, Text input, Switch, Quote and more), each with the stories from the
Astryx Storybook. Drag one onto a page, then pick another story in the block's settings. They take
the active theme's colours, fonts and corners, with 16px text and 44px touch targets. The pages stay
static: `astryx-snapshot.js` holds each story rendered to HTML and only the Astryx CSS those stories
use, so no React is loaded. To refresh it or add a component, install `@astryxdesign/core`, `react`,
`react-dom` and `@stylexjs/stylex` in a scratch folder, edit the list in
`scripts/astryx-snapshot.mjs`, and run `node plugins/studio-kit/scripts/astryx-snapshot.mjs --packages <folder>`.
Interactive behaviour (switches toggling, for example) is not included; the blocks show each state.

**Themes.** The Theme control offers Light, Dark, Dim and High contrast. Dim and High contrast are
derived from the preset; the CSS tab writes them as `:root[data-theme="dim"]` (or `"contrast"`) blocks
for a theme toggle. **From my sites** lists themes taken from the vault's `Webdev Site Library`
(the `site-library` skill writes `theme-bg`, `theme-surface`, `theme-text`, `theme-muted`,
`theme-border` and `theme-accent` into each site note). The server looks for that folder next to the
library, or takes `--sites <folder>` / `STUDIO_SITES`. Only six-digit hex colours are accepted.
Picking a site theme replaces the palette and sets the accent; MASTER.md then records it as a
single light or dark theme.

In an approved component note, add a `## VS Code snippets` section before `## Notes`. Start each
fence with its language and a unique completion prefix, for example `javascript studio-hero-reveal`.
Supported languages are HTML, CSS, JavaScript, JSX, TypeScript, and TSX. Design Studio can copy each
example as source text or download the library as `webdev-components.code-snippets`. Put that file
under `.vscode/` in your project and type a prefix or use VS Code's **Insert Snippet** command.
The download includes the current approved examples with valid component notes and unique prefixes.
