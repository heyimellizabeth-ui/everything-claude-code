'use strict';

// Astryx components (the Storybook stories in astryx-snapshot.js) as page blocks.
// Each story is static HTML from the real component with %%field%% markers where the
// page's text goes. The block fills the markers, and ASTRYX_THEME_CSS points Astryx's
// colour, font and radius tokens at the active Studio theme.
const SNAPSHOT = require('./astryx-snapshot');

const PREFIX = 'astryx';

function typeFor(name) {
  return PREFIX + name.replace(/[^A-Za-z0-9]/g, '');
}

// Fills %%field%% markers. Inside a tag the value is escaped text; in the content it is
// editable text in the dashboard's edit mode. `to` fields become page links.
function fill(html, p, i, ctx, { editable, esc, pages }) {
  const target = pages.some(page => page.id === p.to) ? p.to : 'contact';
  return html
    .replace(/AXID/g, `ax${i}-`)
    .replace(/href="%%to%%"/g, `href="${esc(ctx.link(target))}" data-page="${target}"`)
    .split(/(<[^>]*>)/)
    .map(part => (part.startsWith('<')
      ? part.replace(/%%(\w+)%%/g, (_m, key) => esc(p[key]))
      : part.replace(/%%(\w+)%%/g, (_m, key) => editable(ctx, `${i}.${key}`, 'span', p[key]))))
    .join('');
}

function astryxBlocks(helpers) {
  const blocks = {};
  for (const c of SNAPSHOT.components) {
    blocks[typeFor(c.name)] = {
      name: c.name,
      component: null,
      astryx: c.storybook,
      variants: c.stories.map(s => [s.id, s.name]),
      fields: c.fields,
      defaults: Object.assign({ variant: c.stories[0].id }, c.defaults),
      render(p, i, ctx) {
        const story = c.stories.find(s => s.id === p.variant) || c.stories[0];
        return `<div class="astryx-block" data-story="${helpers.esc(story.storyId)}">${fill(story.html, p, i, ctx, helpers)}</div>`;
      },
    };
  }
  return blocks;
}

// The Studio theme (--p-* variables) mapped onto Astryx's semantic tokens, with the house
// rules for websites: 16px body text and 44px touch targets (Astryx defaults to 14px and 32px).
const ASTRYX_THEME_CSS = `
.astryx-block{margin-block:var(--p-space);max-width:40rem;
--color-accent:var(--p-accent);--color-on-accent:var(--p-on-accent);--color-text-accent:var(--p-accent);--color-icon-accent:var(--p-accent);
--color-accent-muted:color-mix(in srgb,var(--p-accent) 22%,transparent);--focus-outline-color:var(--p-accent);
--color-text-primary:var(--p-text);--color-icon-primary:var(--p-text);--color-text-secondary:var(--p-muted);--color-icon-secondary:var(--p-muted);
--color-background-body:var(--p-bg);--color-background-surface:var(--p-surface);--color-background-card:var(--p-surface);--color-background-popover:var(--p-surface);
--color-border:var(--p-border);--color-border-emphasized:color-mix(in srgb,var(--p-text) 35%,var(--p-border));
--font-family-body:var(--p-body);--font-family-heading:var(--p-display);
--radius-element:min(var(--p-radius),12px);--radius-container:var(--p-radius);
--size-element-sm:36px;--size-element-md:44px;--size-element-lg:52px;
--text-body-size:1rem;--text-label-size:1rem;--text-large-size:1.125rem;--text-supporting-size:.875rem}
.astryx-block p,.astryx-block h3{margin:0;max-width:none}
.astryx-block a{text-decoration:none}
`;

const ASTRYX_CSS = SNAPSHOT.css;

module.exports = { astryxBlocks, ASTRYX_THEME_CSS, ASTRYX_CSS, ASTRYX_VERSION: SNAPSHOT.version, typeFor };
