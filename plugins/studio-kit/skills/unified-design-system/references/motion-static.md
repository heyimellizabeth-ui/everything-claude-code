# Motion on static sites

Static HTML sites (no build step) use the same motion library as React work:
Motion, through its plain-JS API. React projects keep `motion/react` as
`motion-foundations` describes. This file adds the static path, so both
stacks share one set of durations, easings and rules (M1 to M11 in
`rules.md`). [motion]

## When to use

- A static or `/studio-build` site needs more than a CSS transition: a
  staggered entrance, a scroll-linked reveal or a spring.
- Plain CSS transitions stay the first choice for hover, focus and press
  feedback. Add Motion only when CSS cannot do the job (D6).

## How it works

1. Load Motion once, as a module, pinned to an exact version. Copy the file
   into the site (for example `assets/vendor/motion.js`) rather than calling
   a CDN on every page, so a client site never breaks when a CDN changes.
2. Read durations and easings from the same tokens as MASTER.md. Define them
   once as CSS custom properties and read them in JS, so a token change
   updates CSS and JS together.
3. Check `prefers-reduced-motion` first. When it is set, skip movement and
   keep opacity fades of 0.2s or less (M6).
4. Animate only `transform` and `opacity` (M2). Use `inView` for reveals and
   `scroll` for scroll-linked effects, never a scroll listener (M9).

## Tokens

```css
:root {
  --dur-fast: 150ms;
  --dur-medium: 300ms;
  --dur-slow: 500ms;
  --ease-smooth: cubic-bezier(0.22, 1, 0.36, 1);
}
```

```js
// assets/motion-tokens.js
const css = getComputedStyle(document.documentElement);
const ms = (name) => parseFloat(css.getPropertyValue(name)) / 1000;

export const dur = {
  fast: ms("--dur-fast"),
  medium: ms("--dur-medium"),
  slow: ms("--dur-slow"),
};
export const ease = { smooth: [0.22, 1, 0.36, 1] };
export const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
```

## Examples

Reveal each section once as it enters the viewport:

```js
import { animate, inView } from "./vendor/motion.js";
import { dur, ease, reduced } from "./motion-tokens.js";

inView("[data-reveal]", (el) => {
  if (reduced) {
    animate(el, { opacity: [0, 1] }, { duration: 0.2 });
    return;
  }
  animate(
    el,
    { opacity: [0, 1], transform: ["translateY(16px)", "none"] },
    { duration: dur.medium, ease: ease.smooth },
  );
});
```

Stagger a short list (0.1s per child at most):

```js
import { animate, stagger } from "./vendor/motion.js";
import { dur, ease, reduced } from "./motion-tokens.js";

if (!reduced) {
  animate(
    "[data-stagger] > *",
    { opacity: [0, 1], transform: ["translateY(8px)", "none"] },
    { duration: dur.fast, ease: ease.smooth, delay: stagger(0.06) },
  );
}
```

Elements start visible in the HTML and CSS. The script only animates them
in, so the page still reads with JavaScript off.

## Rules

- One motion library per site: Motion. Do not add GSAP or anime.js next to it.
- Pin the exact version you copied, and note it in MASTER.md.
- No perpetual loops unless they show real live state (M7).
- The motion dial still decides how much moves (M10): at dial 2 or below,
  use no Motion at all.
