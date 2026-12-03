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
| `site.js` | The page blocks (each tied to a library component), the sample site in view and edit mode, motion levels, HTML export and the component previews. |
| `engine/` | The studio engine, copied from `prototypes/design-studio-lab/engine`. A test keeps the copies identical. |
| `public/` | The page, its styles and the browser code. `server.js` bundles the browser code with the engine on each request, so there is no build step. |

The Components view re-reads the library every 3 seconds, so an edit in Obsidian shows up on its own.

In an approved component note, add a `## VS Code snippets` section before `## Notes`. Start each
fence with its language and a unique completion prefix, for example `javascript studio-hero-reveal`.
Supported languages are HTML, CSS, JavaScript, JSX, TypeScript, and TSX. Design Studio can copy each
example as source text or download the library as `webdev-components.code-snippets`. Put that file
under `.vscode/` in your project and type a prefix or use VS Code's **Insert Snippet** command.
The download includes the current approved examples with valid component notes and unique prefixes.
