'use strict';

const studio = require('./engine/studio');

const CONTROLS_CSS = `
.draft-actions { display: flex; flex-wrap: wrap; gap: .5rem; }
.draft-actions .btn { padding-inline: .75rem; }
.draft-actions [aria-disabled=true] { opacity: .6; cursor: default; }
`;

function accordion() {
  return {
    html: `<div class="draft-accordion">
  <details name="preview-faq" open>
    <summary>What is included in a site review?</summary>
    <p>We check navigation, readability, and the path to your main action.</p>
  </details>
  <details name="preview-faq">
    <summary>How will I receive the findings?</summary>
    <p>You’ll get annotated screenshots and a list of changes in priority order.</p>
  </details>
</div>`,
    css: `
.draft-accordion { display: grid; gap: .5rem; max-width: 32rem; }
.draft-accordion details { background: var(--p-surface); border: var(--p-bw) solid var(--p-border); border-radius: var(--p-radius); }
.draft-accordion summary { min-height: 44px; padding: .6rem .75rem; font-weight: 600; cursor: pointer; }
.draft-accordion p { color: var(--p-muted); margin: 0 .75rem .75rem; }
`,
  };
}

function carousel() {
  return {
    html: `<section aria-label="Project stages">
  <ul id="draft-slides" class="draft-slides" aria-label="Slides" tabindex="0">
    <li><h3>Website review</h3><p>Find where visitors get stuck.</p></li>
    <li><h3>Design direction</h3><p>Test layout, colour, and type.</p></li>
    <li><h3>Build handoff</h3><p>Share the components and tokens.</p></li>
  </ul>
  <div class="draft-actions">
    <button id="draft-previous" class="btn" type="button" aria-label="Previous slide" aria-controls="draft-slides" aria-disabled="true">Previous</button>
    <button id="draft-next" class="btn" type="button" aria-label="Next slide" aria-controls="draft-slides" aria-disabled="false">Next</button>
  </div>
</section>`,
    css: CONTROLS_CSS + `
.draft-slides { display: flex; gap: .75rem; overflow-x: auto; scroll-snap-type: x mandatory; list-style: none; margin: 0 0 .75rem; padding: 0; }
.draft-slides li { flex: 0 0 80%; scroll-snap-align: start; padding: 1rem; background: var(--p-surface); border: var(--p-bw) solid var(--p-border); border-radius: var(--p-radius); }
.draft-slides p { margin: 0; color: var(--p-muted); }
`,
    script: `
const track = document.getElementById('draft-slides');
const previous = document.getElementById('draft-previous');
const next = document.getElementById('draft-next');
function updateButtons() {
  previous.setAttribute('aria-disabled', String(track.scrollLeft < 1));
  next.setAttribute('aria-disabled', String(track.scrollWidth - track.clientWidth - track.scrollLeft < 1));
}
function move(button, direction) {
  if (button.getAttribute('aria-disabled') === 'true') return;
  const [first, second] = track.children;
  track.scrollBy({ left: direction * (second.offsetLeft - first.offsetLeft) });
}
previous.addEventListener('click', () => move(previous, -1));
next.addEventListener('click', () => move(next, 1));
track.addEventListener('scroll', updateButtons, { passive: true });
window.addEventListener('resize', updateButtons);
updateButtons();`,
  };
}

function cookieBanner() {
  return {
    html: `<div class="draft-cookie">
  <section id="draft-cookie-controls" aria-label="Cookie choices">
    <h3>Optional analytics cookies</h3>
    <p>Allow analytics to help us understand how the site is used.</p>
    <div class="draft-actions">
      <button class="btn" type="button" data-choice="Accepted">Accept</button>
      <button class="btn" type="button" data-choice="Declined">Decline</button>
    </div>
  </section>
  <p id="draft-cookie-status" role="status"></p>
  <button id="draft-cookie-reset" class="btn" type="button" hidden>Reset demo</button>
</div>`,
    css: CONTROLS_CSS + `
.draft-cookie { min-height: calc(100dvh - 2.5rem); display: grid; align-content: end; justify-items: start; }
#draft-cookie-controls { width: 100%; padding: 1rem; background: var(--p-surface); border: var(--p-bw) solid var(--p-border); border-radius: var(--p-radius); }
#draft-cookie-controls p { margin-bottom: .75rem; color: var(--p-muted); }
#draft-cookie-controls .btn { flex: 1; }
#draft-cookie-status:empty { margin: 0; }
#draft-cookie-reset[hidden] { display: none; }
`,
    script: `
const choices = document.getElementById('draft-cookie-controls');
const status = document.getElementById('draft-cookie-status');
const reset = document.getElementById('draft-cookie-reset');
for (const button of choices.querySelectorAll('button[data-choice]')) {
  button.addEventListener('click', () => {
    choices.hidden = true;
    status.textContent = button.dataset.choice + ' in this demo.';
    reset.hidden = false;
    reset.focus();
  });
}
reset.addEventListener('click', () => {
  choices.hidden = false;
  status.textContent = '';
  reset.hidden = true;
  choices.querySelector('button').focus();
});`,
  };
}

function themeRule(eng, S, selector, mode) {
  const { pal, dark, accent, onAccent } = studio.tokens(eng, { ...S, mode, siteTheme: null });
  return `:root${selector}{color-scheme:${dark ? 'dark' : 'light'};--p-bg:${pal.bg};--p-surface:${pal.surface};--p-text:${pal.text};--p-muted:${pal.muted};--p-border:${pal.border};--p-accent:${accent};--p-on-accent:${onAccent}}`;
}

function themeStyles(eng, S) {
  const system = '[data-theme="system"]';
  return `${studio.MODES.map(([id]) => themeRule(eng, S, `[data-theme="${id}"]`, id)).join('\n')}
${themeRule(eng, S, system, 'light')}
@media (prefers-color-scheme: dark) { ${themeRule(eng, S, system, 'dark')} }
@media (prefers-contrast: more) { ${themeRule(eng, S, system, 'contrast')} }`;
}

function themeToggle(eng, S) {
  const options = [['', 'Studio theme'], ['system', 'System'], ...studio.MODES];
  return {
    html: `<div class="draft-theme">
  <label for="preview-theme">Theme</label>
  <select id="preview-theme">${options.map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}</select>
  <div class="card"><h3>Sample panel</h3><p class="muted">A surface, border, and text in the selected palette.</p><span class="badge">Accent</span></div>
</div>`,
    css: `
.draft-theme { display: grid; gap: .5rem; max-width: 32rem; }
.draft-theme select { width: 100%; min-height: 44px; padding-inline: .75rem; background: var(--p-surface); color: var(--p-text); border: var(--p-bw) solid var(--p-border); border-radius: var(--p-radius); font: inherit; }
.draft-theme .card { padding: .75rem; }
.draft-theme .card p { margin-bottom: .5rem; }
.draft-theme .badge { margin-bottom: 0; }
${themeStyles(eng, S)}
`,
    script: `
const theme = document.getElementById('preview-theme');
const root = document.documentElement;
function applyTheme() { root.dataset.theme = theme.value; }
theme.addEventListener('change', applyTheme);
applyTheme();`,
  };
}

const DRAFT_PREVIEWS = {
  Accordion: accordion,
  Carousel: carousel,
  'Cookie banner': cookieBanner,
  'Theme toggle': themeToggle,
};

module.exports = { DRAFT_PREVIEWS, themeStyles };
