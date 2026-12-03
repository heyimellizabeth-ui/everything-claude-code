'use strict';
// Sample site for the dashboard preview. Each page is a list of blocks built from the
// library components, so pages can be rearranged and edited. Pure functions (state in,
// HTML out) so the browser and the tests share them.
const { FONTS } = require('./engine/data');
const studio = require('./engine/studio');
const { DRAFT_PREVIEWS, themeStyles } = require('./draft-previews');
const { componentBlocks, COMPONENT_BLOCK_CSS, COMPONENT_BLOCK_SCRIPT } = require('./component-blocks');
const { draftBlocks, DRAFT_BLOCK_CSS, DRAFT_BLOCK_SCRIPT } = require('./draft-blocks');
const { astryxBlocks, ASTRYX_CSS, ASTRYX_THEME_CSS } = require('./astryx-blocks');

const BLOCK_DRAG_TYPE = 'application/x-studio-block';
const MAX_BLOCKS = 40;

const PAGES = [
  { id: 'home', name: 'Home' },
  { id: 'about', name: 'About' },
  { id: 'services', name: 'Services' },
  { id: 'contact', name: 'Contact' },
];

// Lizzy's house accent. Rule C10: a purple accent chosen in MASTER.md is not slop.
const HOUSE_ACCENT = '#7c3aed';

const esc = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = x => JSON.parse(JSON.stringify(x));

function gateChecks(eng, S) {
  const t = studio.tokens(eng, S);
  return studio.checks(eng, S, t).map(c => (c.id === 'slop' && S.accent.toLowerCase() === HOUSE_ACCENT
    ? Object.assign({}, c, { state: 'ok', detail: 'Deliberate purple accent (rule C10)' })
    : c));
}

function flag(checks, id, rule) {
  const c = checks.find(x => x.id === id);
  if (!c || c.state === 'ok') return '';
  return ` data-gate="${esc(`${c.name}: ${c.detail} (${rule})`)}"`;
}

// Motion dial (M10): 2 or below is static, 3 to 5 fades, 6 to 8 slides, 9 and 10 a deliberate sequence.
function motionLevel(m) {
  if (m <= 2) return 0;
  if (m <= 5) return 1;
  if (m <= 8) return 2;
  return 3;
}
const MOTION_TEXT = [
  'Static: no animation, hard cuts.',
  'Calm: sections fade in as they appear.',
  'Lively: sections slide up and cards follow one by one.',
  'Cinematic: a longer staggered entrance on every section.',
];

// ---------- blocks ----------

// ctx: { g, name, edit, page, link(pageId) }
function editable(ctx, path, tag, value, attrs = '') {
  const e = ctx.edit ? ` data-edit="${esc(path)}" contenteditable="plaintext-only" spellcheck="true"` : '';
  return `<${tag}${attrs}${e}>${esc(value)}</${tag}>`;
}

function button(ctx, path, label, pageId, primary) {
  const gate = primary ? flag(ctx.g, 'button', 'C5') : '';
  const destination = PAGES.some(p => p.id === pageId) ? pageId : 'contact';
  return `<a class="btn${primary ? ' primary' : ''}" href="${esc(ctx.link(destination))}" data-page="${destination}"${gate}><span${ctx.edit ? ` data-edit="${esc(path)}" contenteditable="plaintext-only"` : ''}>${esc(label)}</span></a>`;
}

function heading(ctx, i, p, level) {
  return editable(ctx, `${i}.title`, level, p.title);
}

const COMPONENT_BLOCKS = componentBlocks({ editable, heading, button, esc });
const DRAFT_BLOCKS = draftBlocks({ editable, heading });
const ASTRYX_BLOCKS = astryxBlocks({ editable, esc, pages: PAGES });

const BLOCKS = {
  hero: {
    name: 'Hero',
    component: 'Hero',
    variants: [['split', 'Text and image'], ['centered', 'Centred text'], ['text', 'Text only']],
    fields: [['title', 'Headline', 'text'], ['text', 'Intro (at most 20 words)', 'textarea'], ['primary', 'Main button', 'text'], ['secondary', 'Second button', 'text']],
    defaults: { variant: 'split', title: 'Websites that feel made for you', text: 'We design and build multi-page sites for small studios, shops and venues.', primary: 'Book a call', primaryTo: 'contact', secondary: 'See services', secondaryTo: 'services' },
    render(p, i, ctx) {
      const art = p.variant === 'split' ? '<div class="hero-art" role="img" aria-label="Placeholder for a project photo">Project photo</div>' : '';
      const muted = ctx.g.some(c => c.id === 'muted' && c.state !== 'ok') ? ' gate-muted' : '';
      return `<section class="hero hero-${esc(p.variant)}"><div class="hero-copy">${heading(ctx, i, p, ctx.first ? 'h1' : 'h2')}
${editable(ctx, `${i}.text`, 'p', p.text, ` class="lead${muted}"`)}
<div class="ctas">${button(ctx, `${i}.primary`, p.primary, p.primaryTo || 'contact', true)}${p.secondary ? button(ctx, `${i}.secondary`, p.secondary, p.secondaryTo || 'services', false) : ''}</div></div>${art}</section>`;
    },
  },
  cards: {
    name: 'Cards',
    component: 'Card',
    variants: [['3', 'Three columns'], ['2', 'Two columns']],
    fields: [['title', 'Section heading', 'text']],
    items: [['tag', 'Badge'], ['title', 'Title'], ['text', 'Text']],
    defaults: { variant: '3', title: 'What we do', items: [
      { tag: 'Design', title: 'Brand and layout', text: 'A look that fits your business, set down in one design file.' },
      { tag: 'Build', title: 'Fast, accessible pages', text: 'Real pages with real navigation, tested on a slow phone.' },
      { tag: 'Care', title: 'Updates after launch', text: 'Small changes each month so the site stays current.' },
    ] },
    render(p, i, ctx) {
      const cards = (p.items || []).map((it, j) => `<article class="card">${editable(ctx, `${i}.items.${j}.tag`, 'span', it.tag, ' class="badge"')}${editable(ctx, `${i}.items.${j}.title`, 'h3', it.title)}${editable(ctx, `${i}.items.${j}.text`, 'p', it.text, ' class="muted"')}</article>`).join('');
      return `<section class="section">${heading(ctx, i, p, 'h2')}<div class="cards cols-${esc(p.variant)}">${cards}</div></section>`;
    },
  },
  text: {
    name: 'Text',
    component: null,
    variants: [['narrow', 'Reading width'], ['wide', 'Full width']],
    fields: [['title', 'Heading', 'text'], ['text', 'First paragraph', 'textarea'], ['text2', 'Second paragraph', 'textarea']],
    defaults: { variant: 'narrow', title: 'About us', text: 'We are a small studio. Every site starts with a short design read, then one design file that every page follows.', text2: 'We keep things plain: clear words, readable type and pages that work without a fast connection.' },
    render(p, i, ctx) {
      return `<section class="section${p.variant === 'narrow' ? ' narrow' : ''}">${heading(ctx, i, p, ctx.first ? 'h1' : 'h2')}${editable(ctx, `${i}.text`, 'p', p.text)}${p.text2 ? editable(ctx, `${i}.text2`, 'p', p.text2, ' class="muted"') : ''}</section>`;
    },
  },
  steps: {
    name: 'Steps',
    component: null,
    variants: [['list', 'Numbered list'], ['row', 'In a row']],
    fields: [['title', 'Heading', 'text']],
    items: [['title', 'Step'], ['text', 'Text']],
    defaults: { variant: 'list', title: 'How a project runs', items: [
      { title: 'Talk.', text: 'One call about what you need.' },
      { title: 'Design.', text: 'A preview you can click through.' },
      { title: 'Build and launch.', text: 'Checked on phones before it goes live.' },
    ] },
    render(p, i, ctx) {
      const items = (p.items || []).map((it, j) => `<li>${editable(ctx, `${i}.items.${j}.title`, 'strong', it.title)} ${editable(ctx, `${i}.items.${j}.text`, 'span', it.text)}</li>`).join('');
      return `<section class="section narrow">${heading(ctx, i, p, ctx.first ? 'h1' : 'h2')}<ol class="steps steps-${esc(p.variant)}">${items}</ol></section>`;
    },
  },
  table: {
    name: 'Table',
    component: 'Table',
    variants: [['tabs', 'With tabs'], ['plain', 'Table only']],
    fields: [['title', 'Heading', 'text']],
    defaults: { variant: 'tabs', title: 'Services' },
    render(p, i, ctx) {
      const tabs = p.variant === 'tabs' ? '<div class="tabs" role="tablist" aria-label="Service type"><button role="tab" aria-selected="true" type="button">Websites</button><button role="tab" aria-selected="false" type="button">Care plans</button></div>' : '';
      return `<section class="section">${heading(ctx, i, p, ctx.first ? 'h1' : 'h2')}${tabs}
<table><thead><tr><th scope="col">Package</th><th scope="col">Pages</th><th scope="col">Timeline</th><th scope="col">Status</th></tr></thead>
<tbody><tr><td>Starter</td><td class="num">4</td><td>3 weeks</td><td><span class="badge">Open</span></td></tr>
<tr><td>Studio</td><td class="num">8</td><td>6 weeks</td><td><span class="badge">Open</span></td></tr>
<tr><td>Custom</td><td class="num">12+</td><td>On request</td><td><span class="badge quiet">Waitlist</span></td></tr></tbody></table></section>`;
    },
  },
  form: {
    name: 'Contact form',
    component: 'Form',
    variants: [['error', 'Show an error state'], ['clean', 'Empty form']],
    fields: [['title', 'Heading', 'text'], ['text', 'Intro', 'textarea'], ['button', 'Button', 'text']],
    defaults: { variant: 'error', title: 'Contact', text: 'Tell us a little about your project. We reply within two working days.', button: 'Send message' },
    render(p, i, ctx) {
      const err = p.variant === 'error';
      const id = `f${i}`;
      return `<section class="section narrow">${heading(ctx, i, p, ctx.first ? 'h1' : 'h2')}${editable(ctx, `${i}.text`, 'p', p.text, ' class="muted"')}
<form class="form" onsubmit="return false"><div class="field"><label for="${id}-name">Name</label><input id="${id}-name" autocomplete="name"></div>
<div class="field"><label for="${id}-email">Email</label><input id="${id}-email" type="email"${err ? ` aria-invalid="true" aria-describedby="${id}-err" value="lizzy@"` : ''}>
${err ? `<p class="error" id="${id}-err">This email is missing the part after @. Add your domain, like name@studio.nl.</p>` : ''}</div>
<div class="field"><label for="${id}-msg">Message</label><textarea id="${id}-msg" rows="4"></textarea><p class="help muted">A few lines is enough.</p></div>
<button class="btn primary" type="submit"${flag(ctx.g, 'button', 'C5')}><span${ctx.edit ? ` data-edit="${i}.button" contenteditable="plaintext-only"` : ''}>${esc(p.button)}</span></button></form></section>`;
    },
  },
  cta: {
    name: 'Call to action',
    component: 'Button',
    variants: [['surface', 'Quiet panel'], ['accent', 'Accent panel']],
    fields: [['title', 'Heading', 'text'], ['text', 'Text', 'textarea'], ['primary', 'Button', 'text']],
    defaults: { variant: 'surface', title: 'Ready to start?', text: 'One short call is enough to plan your site.', primary: 'Book a call', primaryTo: 'contact' },
    render(p, i, ctx) {
      return `<section class="section"><div class="cta cta-${esc(p.variant)}">${heading(ctx, i, p, 'h2')}${editable(ctx, `${i}.text`, 'p', p.text)}<div class="ctas">${button(ctx, `${i}.primary`, p.primary, p.primaryTo || 'contact', p.variant !== 'accent')}</div></div></section>`;
    },
  },
  image: {
    name: 'Image slot',
    component: null,
    variants: [['wide', 'Wide 16:9'], ['photo', 'Photo 4:3']],
    fields: [['label', 'What the image shows', 'text']],
    defaults: { variant: 'wide', label: 'Photo of the studio' },
    render(p, i, ctx) {
      return `<section class="section"><div class="image-slot slot-${esc(p.variant)}" role="img" aria-label="${esc(p.label)}">${editable(ctx, `${i}.label`, 'span', p.label)}</div></section>`;
    },
  },
  header: {
    name: 'Header', component: 'Header', variants: [['standard', 'Brand and navigation']],
    fields: [['title', 'Site name', 'text']], defaults: { variant: 'standard', title: '' },
    render(p, i, ctx) { return nav(ctx.page, p.title || ctx.name, ctx.g, ctx.link); },
  },
  navigation: {
    name: 'Navigation', component: 'Navigation', variants: [['standard', 'Page links']],
    fields: [['label', 'Navigation label', 'text']], defaults: { variant: 'standard', label: 'Page links' },
    render(p, i, ctx) {
      return `<nav class="block-nav" aria-label="${esc(p.label)}"><ul>${navLinks(ctx.page, ctx.g, ctx.link)}</ul></nav>`;
    },
  },
  footer: {
    name: 'Footer', component: 'Footer', variants: [['standard', 'Brand and page links']],
    fields: [['title', 'Site name', 'text'], ['text', 'Footer text', 'textarea']], defaults: { variant: 'standard', title: '', text: '' },
    render(p, i, ctx) {
      return `<footer class="site-footer"><div>${editable(ctx, `${i}.title`, 'strong', p.title || ctx.name)}${editable(ctx, `${i}.text`, 'p', p.text, ' class="muted"')}</div><ul>${navLinks(ctx.page, ctx.g, ctx.link)}</ul></footer>`;
    },
  },
  ...COMPONENT_BLOCKS,
  ...DRAFT_BLOCKS,
  ...ASTRYX_BLOCKS,
};

const COMPONENT_TYPES = new Map(Object.entries(BLOCKS)
  .filter(([, def]) => def.component).map(([type, def]) => [def.component, type]));
const PAGE_HEADINGS = new Set(['hero', 'text', 'steps', 'table', 'form', 'accordion', 'carousel', 'cookieBanner']);

function block(type, props) {
  return { type, props: Object.assign(clone(BLOCKS[type].defaults), props || {}) };
}

const DEFAULT_LAYOUTS = {
  home: [block('hero'), block('cards'), block('cta')],
  about: [block('text', { title: 'About us' }), block('steps')],
  services: [block('table', { title: 'Services' }), block('cta', { title: 'Not sure which package fits?', text: 'Tell us about your project and we will suggest one.', primary: 'Ask us' })],
  contact: [block('form')],
};

function defaultLayouts() { return clone(DEFAULT_LAYOUTS); }

// Keeps only known block types and plain string props, so saved files cannot inject markup.
function cleanLayouts(input) {
  const out = defaultLayouts();
  if (!input || typeof input !== 'object') return out;
  for (const pg of PAGES) {
    if (!Array.isArray(input[pg.id])) continue;
    out[pg.id] = input[pg.id].filter(b => b && typeof b.type === 'string' && Object.hasOwn(BLOCKS, b.type)).slice(0, MAX_BLOCKS).map(b => {
      const base = block(b.type);
      const props = b.props && typeof b.props === 'object' ? b.props : {};
      for (const [k, v] of Object.entries(props)) {
        if (typeof v === 'string' && Object.hasOwn(base.props, k) && typeof base.props[k] === 'string') base.props[k] = v.slice(0, 600);
        if (k === 'items' && Array.isArray(v) && BLOCKS[b.type].items) {
          base.props.items = v.slice(0, 12).map(it => Object.fromEntries(BLOCKS[b.type].items.map(([f]) => [f, String((it && it[f]) || '').slice(0, 300)])));
        }
      }
      if (!BLOCKS[b.type].variants.some(([v]) => v === base.props.variant)) base.props.variant = BLOCKS[b.type].defaults.variant;
      return base;
    });
  }
  return out;
}

// ---------- chrome ----------

function navLinks(page, g, link) {
  return PAGES.map(p => `<li><a href="${link(p.id)}" data-page="${p.id}"${p.id === page ? ' aria-current="page"' + flag(g, 'link', 'C5') : ''}>${p.name}</a></li>`).join('');
}

function nav(page, name, g, link) {
  const links = navLinks(page, g, link);
  return `<header class="site-header"><a class="logo" href="${link('home')}" data-page="home">${esc(name)}</a>
<nav aria-label="Main"><ul class="nav-inline">${links}</ul>
<details class="nav-mobile"><summary>Menu</summary><ul>${links}</ul></details></nav>
<a class="btn primary" href="${link('contact')}" data-page="contact"${flag(g, 'button', 'C5')}>Get in touch</a></header>`;
}

function footer(name, g, link) {
  const links = PAGES.map((p, i) => `<li><a href="${link(p.id)}" data-page="${p.id}"${i === 0 ? flag(g, 'link', 'C5') : ''}>${p.name}</a></li>`).join('');
  return `<footer class="site-footer"><div><strong>${esc(name)}</strong><p class="muted">Keizersgracht 1, Amsterdam<br>hello@example.com</p></div>
<ul>${links}</ul><p class="muted legal">Sample content for the design preview.</p></footer>`;
}

// ---------- styles ----------

function motionCss(level) {
  if (!level) return '';
  const dist = [0, 0, 16, 32][level];
  const step = [0, 40, 80, 140][level];
  const scale = level === 3 ? ' scale(.98)' : '';
  return `.js .block:not(.in){opacity:0;transform:translateY(${dist}px)${scale}}
.js .block{transition:opacity var(--p-dur) var(--p-ease),transform var(--p-dur) var(--p-ease);transition-delay:calc(var(--i,0) * ${step}ms)}
${level >= 2 ? `.js .block:not(.in) .card{opacity:0;transform:translateY(${dist / 2}px)}
.js .block .card{transition:opacity var(--p-dur) var(--p-ease),transform var(--p-dur) var(--p-ease)}
.js .block .card:nth-child(2){transition-delay:${step}ms}.js .block .card:nth-child(3){transition-delay:${step * 2}ms}` : ''}
${level >= 2 ? '.btn:active{transform:scale(.97)}.btn{transition:background-color var(--p-dur),box-shadow var(--p-dur),transform 120ms}' : ''}
@media (prefers-reduced-motion:reduce){.js .block:not(.in),.js .block:not(.in) .card{transform:none}.js .block,.js .block .card{transition:opacity 200ms linear;transition-delay:0ms}.btn:active{transform:none}}`;
}

function siteCss(S, level, dark) {
  return `*{box-sizing:border-box}html{color-scheme:${dark ? 'dark' : 'light'}}body{margin:0;background:var(--p-bg);color:var(--p-text);font:1rem/1.6 var(--p-body)}
:root{--p-ease:cubic-bezier(.22,1,.36,1)}
h1,h2,h3{font-family:var(--p-display);font-weight:var(--p-dw);letter-spacing:var(--p-track);text-transform:var(--p-case);line-height:1.15;text-wrap:balance;margin:0 0 .5em}
h1{font-size:var(--p-h)}h2{font-size:1.5rem}h3{font-size:1.15rem}p{margin:0 0 1em;max-width:62ch}.muted{color:var(--p-muted)}
a{color:var(--p-accent)}:focus-visible{outline:2px solid var(--p-accent);outline-offset:2px}
.site-header{display:flex;align-items:center;gap:1.5rem;padding:1rem clamp(1rem,4vw,3rem);border-bottom:var(--p-bw) solid var(--p-border);background:var(--p-surface)}
.block-nav{margin-block:var(--p-space)}.block-nav ul{flex-wrap:wrap}
.logo{font-family:var(--p-display);font-weight:var(--p-dw);color:var(--p-text);text-decoration:none;font-size:1.15rem}
nav{margin-left:auto}nav ul{list-style:none;margin:0;padding:0;display:flex;gap:1.25rem}nav a{color:var(--p-text);text-decoration:none;padding:.5rem 0;display:inline-block}
nav a[aria-current=page]{color:var(--p-accent);font-weight:600;text-decoration:underline;text-underline-offset:.35em}
.nav-mobile{display:none}.nav-mobile summary{cursor:pointer;min-height:44px;display:flex;align-items:center}
.nav-mobile ul{flex-direction:column;position:absolute;right:1rem;background:var(--p-surface);border:var(--p-bw) solid var(--p-border);border-radius:var(--p-radius);padding:.75rem 1rem;z-index:2}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 1.25rem;border-radius:min(var(--p-radius),999px);border:var(--p-bw) solid var(--p-border);background:var(--p-surface);color:var(--p-text);font:600 1rem var(--p-body);text-decoration:none;cursor:pointer;transition:background-color var(--p-dur),box-shadow var(--p-dur)}
.btn.primary{background:var(--p-accent);border-color:var(--p-accent);color:var(--p-on-accent)}
@media (hover:hover){.btn:hover{box-shadow:var(--p-shadow)}}
main{padding:0 clamp(1rem,4vw,3rem)}.section{padding:calc(var(--p-space)*2.5) 0}.narrow{max-width:46rem}
.hero{display:grid;grid-template-columns:var(--p-hero-cols);gap:2rem;align-items:center;padding:calc(var(--p-space)*3) 0;text-align:var(--p-align)}
.hero p{margin-inline:var(--p-pmargin)}.ctas{display:flex;gap:.75rem;flex-wrap:wrap;justify-content:var(--p-justify)}
.hero-centered,.hero-text{grid-template-columns:minmax(0,1fr)}.hero-centered{text-align:center}.hero-centered p{margin-inline:auto}.hero-centered .ctas{justify-content:center}
.hero-text{text-align:left}.hero-text p{margin-inline:0}.hero-text .ctas{justify-content:flex-start}
.hero-art{aspect-ratio:4/3;border-radius:var(--p-radius);background:var(--p-surface);border:var(--p-bw) dashed var(--p-border);display:grid;place-items:center;color:var(--p-muted)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:var(--p-space)}.cards.cols-2{grid-template-columns:repeat(auto-fit,minmax(18rem,1fr))}
.card{background:var(--p-surface);border:var(--p-bw) solid var(--p-border);border-radius:var(--p-radius);padding:calc(var(--p-space)*1.25);box-shadow:var(--p-shadow)}
.badge{display:inline-block;font-size:.875rem;font-weight:600;padding:.15rem .6rem;border-radius:999px;background:var(--p-accent);color:var(--p-on-accent);margin-bottom:.75rem}
.badge.quiet{background:var(--p-border);color:var(--p-text)}
.steps{padding-left:1.25rem}.steps li{margin-bottom:.5rem}
.steps-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:var(--p-space);padding:0;list-style:none;counter-reset:s}
.steps-row li{counter-increment:s;border-top:var(--p-bw) solid var(--p-border);padding-top:.75rem}.steps-row li::before{content:counter(s);display:block;font-family:var(--p-display);font-size:1.5rem;color:var(--p-accent)}
.tabs{display:inline-flex;gap:.25rem;border:var(--p-bw) solid var(--p-border);border-radius:var(--p-radius);padding:.25rem;margin-bottom:1.5rem}
.tabs button{min-height:40px;padding:0 1rem;border:0;border-radius:calc(var(--p-radius) - 4px);background:none;color:var(--p-text);font:inherit;cursor:pointer}
.tabs [aria-selected=true]{background:var(--p-accent);color:var(--p-on-accent);font-weight:600}
table{width:100%;border-collapse:collapse;background:var(--p-surface)}th,td{text-align:left;padding:.75rem;border-bottom:1px solid var(--p-border)}td.num{font-variant-numeric:tabular-nums}
.form{display:grid;gap:1.25rem}.field{display:grid;gap:.35rem}label{font-weight:600}
input,textarea{font:inherit;font-size:1rem;min-height:44px;padding:.6rem .75rem;border:var(--p-bw) solid var(--p-border);border-radius:min(var(--p-radius),12px);background:var(--p-surface);color:var(--p-text)}
[aria-invalid=true]{border-color:#c62828}.error{color:#c62828;margin:0;font-size:.95rem}.help{margin:0;font-size:.95rem}
.cta{border-radius:var(--p-radius);padding:calc(var(--p-space)*2);border:var(--p-bw) solid var(--p-border);background:var(--p-surface)}
.cta-accent{background:var(--p-accent);border-color:var(--p-accent);color:var(--p-on-accent)}.cta-accent .btn{background:var(--p-surface);color:var(--p-text);border-color:var(--p-surface)}
.image-slot{border-radius:var(--p-radius);border:var(--p-bw) dashed var(--p-border);background:var(--p-surface);display:grid;place-items:center;color:var(--p-muted)}
.slot-wide{aspect-ratio:16/9}.slot-photo{aspect-ratio:4/3;max-width:40rem}
.site-footer{display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:2rem;padding:2.5rem clamp(1rem,4vw,3rem);margin-top:3rem;border-top:var(--p-bw) solid var(--p-border);background:var(--p-surface)}
.site-footer ul{list-style:none;padding:0;margin:0;display:grid;gap:.25rem}.legal{grid-column:1/-1;font-size:.95rem}
@media (max-width:767px){.nav-inline{display:none}.nav-mobile{display:block}.site-header .btn{display:none}.hero{grid-template-columns:minmax(0,1fr);text-align:left}.hero p{margin-inline:0}.ctas{justify-content:flex-start}}
@media (prefers-reduced-motion:reduce){*{transition-duration:0ms}}
${motionCss(level)}
body.show-gate [data-gate]{outline:3px dashed #d32f2f;outline-offset:3px;position:relative}
body.show-gate [data-gate]::after{content:attr(data-gate);position:absolute;left:0;top:calc(100% + 6px);z-index:5;width:max-content;max-width:16rem;padding:.3rem .5rem;font:600 .75rem/1.3 system-ui,sans-serif;text-transform:none;letter-spacing:0;color:#fff;background:#b71c1c;border-radius:4px}
body.show-gate .gate-muted{outline:3px dashed #ef6c00;outline-offset:3px}`;
}

// Editor overlay: only in the dashboard's edit mode, never in exported pages.
const EDIT_CSS = `.block{position:relative}.editing .block{outline:1px dashed transparent;outline-offset:4px}
.editing .block:hover{outline-color:#a78bfa}.editing .block.selected{outline:2px solid #7c3aed}
.editing [data-edit]{cursor:text;border-radius:3px}.editing [data-edit]:hover{background:rgba(124,58,237,.08)}.editing [data-edit]:focus{outline:2px solid #7c3aed;outline-offset:2px}
.block-bar{position:absolute;bottom:-16px;right:0;z-index:10;display:none;gap:2px;padding:2px;background:#1b1a20;border-radius:6px;font:600 12px/1 system-ui,sans-serif}
.editing .block:hover .block-bar,.editing .block.selected .block-bar{display:flex}
.block-bar button,.block-bar span{min-width:28px;height:28px;padding:0 6px;border:0;border-radius:4px;background:none;color:#fff;font:inherit;cursor:pointer;display:grid;place-items:center}
.block-bar button:hover{background:#7c3aed}.block-bar .grip{cursor:grab}.block-bar .bname{color:#c4b5fd;cursor:default}
.drop-line{height:0;position:relative;pointer-events:none;z-index:2}.drop-line::before{content:'';position:absolute;inset:-2px 0 auto;height:4px;background:#7c3aed;border-radius:4px}
.empty-drop{margin:2rem 0;padding:3rem;border:2px dashed #a78bfa;border-radius:12px;text-align:center;color:#7c3aed;font:600 1rem system-ui,sans-serif}`;

const SCRIPT = `(function(){document.documentElement.classList.add('js');
var blocks=[].slice.call(document.querySelectorAll('.block'));
if(document.body.hasAttribute('data-still')){blocks.forEach(function(b){b.classList.add('in');});return;}
if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{threshold:.15});blocks.forEach(function(b){io.observe(b);});}
else blocks.forEach(function(b){b.classList.add('in');});})();`;

const EDIT_SCRIPT = `(function(){var send=function(m){parent.postMessage({studio:m},'*');};
document.addEventListener('click',function(e){var bar=e.target.closest('[data-act]');if(bar){e.preventDefault();send({act:bar.getAttribute('data-act'),index:+bar.closest('.block').getAttribute('data-block')});return;}
if(e.target.closest('[data-edit]')){e.preventDefault();var b=e.target.closest('.block');if(b)send({act:'select',index:+b.getAttribute('data-block')});return;}
var a=e.target.closest('[data-page]');if(a){e.preventDefault();send({act:'page',page:a.getAttribute('data-page')});return;}
var b2=e.target.closest('.block');if(b2)send({act:'select',index:+b2.getAttribute('data-block')});});
var orig='',cancel=false;var ed=function(t){return t.hasAttribute&&t.hasAttribute('data-edit');};var tidy=function(v){return v.replace(/\\s+/g,' ').trim();};
document.addEventListener('focusin',function(e){if(ed(e.target))orig=e.target.textContent;});
document.addEventListener('focusout',function(e){var t=e.target;if(!ed(t))return;var v=tidy(t.textContent);if(cancel||!v){cancel=false;t.textContent=orig;return;}if(t.textContent!==v)t.textContent=v;if(v!==tidy(orig))send({act:'edit',path:t.getAttribute('data-edit'),value:v});});
document.addEventListener('keydown',function(e){if(!ed(e.target))return;if(e.key==='Escape'){e.preventDefault();cancel=true;e.target.blur();}else if(e.key==='Enter'&&e.target.tagName!=='P'){e.preventDefault();e.target.blur();}});
var dragType='${BLOCK_DRAG_TYPE}';
var line=document.createElement('div');line.className='drop-line';
var main=document.querySelector('main');
function spot(y){return Array.from(main.children).filter(function(b){return b.matches('.block');}).find(function(b){var r=b.getBoundingClientRect();return y<r.top+r.height/2;});}
function accept(e){return e.dataTransfer&&e.dataTransfer.types.includes(dragType);}
document.addEventListener('dragstart',function(e){var g=e.target.closest('.grip');if(g){e.dataTransfer.setData(dragType,'move:'+g.closest('.block').getAttribute('data-block'));e.dataTransfer.effectAllowed='move';}});
document.addEventListener('dragover',function(e){if(!accept(e))return;e.preventDefault();main.insertBefore(line,spot(e.clientY)||null);});
document.addEventListener('dragleave',function(e){if(!e.relatedTarget)line.remove();});
document.addEventListener('dragend',function(){line.remove();});
document.addEventListener('drop',function(e){if(!accept(e))return;e.preventDefault();line.remove();var before=spot(e.clientY);var index=before?Number(before.dataset.block):main.querySelectorAll(':scope > .block').length;var data=e.dataTransfer.getData(dragType);
if(data.startsWith('new:'))send({act:'insert',type:data.slice(4),index:index});else if(data.startsWith('move:'))send({act:'move',from:Number(data.slice(5)),to:index});});
})();`;

// ---------- pages ----------

function head(eng, S, title) {
  const t = studio.tokens(eng, S);
  const f = FONTS.find(x => x.id === S.font) || FONTS[0];
  const style = Object.entries(studio.previewVars(S, t, f)).map(([k, v]) => `${k}:${v}`).join(';');
  return { f, t, open: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${f.gf}&display=swap">`, style };
}

// opts: { layout, showGate, edit, selected, scroll, exportFiles }
function sampleSite(eng, S, page, opts = {}) {
  const p = PAGES.some(x => x.id === page) ? page : 'home';
  const layouts = opts.layouts || DEFAULT_LAYOUTS;
  const blocks = Array.isArray(layouts[p]) ? layouts[p] : DEFAULT_LAYOUTS[p];
  const g = gateChecks(eng, S);
  const name = S.project || 'Sample studio';
  const link = opts.exportFiles ? id => `${id === 'home' ? 'index' : id}.html` : id => `#${id}`;
  const level = motionLevel(S.dials[1]);
  const h = head(eng, S, `${PAGES.find(x => x.id === p).name} | ${name}`);
  const ctx = { g, name, edit: !!opts.edit, page: p, link };
  const firstHeading = blocks.findIndex(b => PAGE_HEADINGS.has(b.type));
  const hasComponent = blocks.some(b => Object.hasOwn(COMPONENT_BLOCKS, b.type));
  const hasDraft = blocks.some(b => Object.hasOwn(DRAFT_BLOCKS, b.type));
  const hasAstryx = blocks.some(b => Object.hasOwn(ASTRYX_BLOCKS, b.type));
  const body = blocks.map((b, i) => {
    if (!Object.hasOwn(BLOCKS, b.type)) return '';
    const def = BLOCKS[b.type];
    const inner = def.render(Object.assign(clone(def.defaults), b.props), i, { ...ctx, first: i === firstHeading });
    const bar = opts.edit ? `<div class="block-bar" contenteditable="false"><span class="grip" draggable="true" title="Drag to move" aria-label="Drag to move">⠿</span><span class="bname">${esc(def.name)}</span><button type="button" data-act="up" title="Move up" aria-label="Move up">↑</button><button type="button" data-act="down" title="Move down" aria-label="Move down">↓</button><button type="button" data-act="duplicate" title="Duplicate" aria-label="Duplicate">⧉</button><button type="button" data-act="remove" title="Delete" aria-label="Delete">✕</button></div>` : '';
    return `<div class="block${opts.selected === i ? ' selected' : ''}" data-block="${i}" data-component="${b.type}" style="--i:${i}">${bar}${inner}</div>`;
  }).join('\n');
  const empty = opts.edit && !blocks.length ? '<div class="empty-drop">Drag a block here from the left</div>' : '';
  // Dashboard only: page links, undo keys, and keeping the scroll position across re-renders.
  const nav = opts.exportFiles ? '' : `<script>(function(){var send=function(m){parent.postMessage({studio:m},'*');};
document.addEventListener('click',function(e){var a=e.target.closest('[data-page]');if(a&&!document.body.classList.contains('editing')){e.preventDefault();parent.postMessage({studioPage:a.getAttribute('data-page')},'*');}});
document.addEventListener('keydown',function(e){var k=e.key.toLowerCase();if(!(e.metaKey||e.ctrlKey)||(k!=='z'&&k!=='y')||e.target.isContentEditable||/INPUT|TEXTAREA/.test(e.target.tagName))return;e.preventDefault();send({act:e.shiftKey||k==='y'?'redo':'undo'});});
window.addEventListener('scroll',function(){send({act:'scroll',y:window.scrollY});},{passive:true});
var y=${Number(opts.scroll) || 0};if(y)window.scrollTo(0,y);})();</script>`;
  const classes = [opts.showGate ? 'show-gate' : '', opts.edit ? 'editing' : ''].filter(Boolean).join(' ');
  const styles = [siteCss(S, level, h.t.dark), opts.edit && EDIT_CSS, hasComponent && COMPONENT_BLOCK_CSS, hasDraft && DRAFT_BLOCK_CSS, hasAstryx && ASTRYX_CSS, hasAstryx && ASTRYX_THEME_CSS];
  if (blocks.some(b => b.type === 'themeToggle')) styles.push(themeStyles(eng, S));
  const scripts = [SCRIPT, opts.edit && EDIT_SCRIPT, hasComponent && COMPONENT_BLOCK_SCRIPT, hasDraft && DRAFT_BLOCK_SCRIPT];
  const header = blocks.some(b => b.type === 'header') ? '' : navHtml(p, name, g, link);
  const bottom = blocks.some(b => b.type === 'footer') ? '' : footer(name, g, link);
  return `${h.open}<style>:root{${h.style}}${styles.filter(Boolean).join('')}</style></head>
<body${classes ? ` class="${classes}"` : ''}${opts.still ? ' data-still' : ''}>${header}<main>${body}${empty}</main>${bottom}
<script>${scripts.filter(Boolean).join('\n')}</script>${nav}
</body></html>`;
}

function navHtml(page, name, g, link) { return nav(page, name, g, link); }

function exportSite(eng, S, layouts) {
  const files = {};
  for (const p of PAGES) files[p.id === 'home' ? 'index.html' : `${p.id}.html`] = sampleSite(eng, S, p.id, { layouts, exportFiles: true });
  return files;
}

// ---------- component previews (Components view) ----------

const hashLink = id => `#${id}`;
const SNIPPETS = {
  Button: g => `<div class="ctas" style="justify-content:flex-start"><button class="btn primary" type="button"${flag(g, 'button', 'C5')}>Book a call</button><button class="btn" type="button">See services</button></div>`,
  Input: () => '<div class="field"><label for="p-name">Name</label><input id="p-name" autocomplete="name"></div>',
  Form: (g, name) => BLOCKS.form.render(BLOCKS.form.defaults, 0, { g, name, link: hashLink }).replace(/^[\s\S]*?(<form)/, '$1').replace('</section>', ''),
  Card: () => '<article class="card" style="max-width:20rem"><span class="badge">Design</span><h3>Brand and layout</h3><p class="muted">A look that fits your business.</p></article>',
  Navigation: (g, name) => nav('home', name, g, hashLink).replace(/<a class="btn[\s\S]*?<\/a><\/header>/, '</header>'),
  Header: (g, name) => nav('home', name, g, hashLink),
  Footer: (g, name) => footer(name, g, hashLink),
  Hero: (g, name) => BLOCKS.hero.render(BLOCKS.hero.defaults, 0, { g, name, link: hashLink, first: true }),
  Modal: () => '<div class="card" role="dialog" aria-labelledby="m-t" style="max-width:24rem"><h3 id="m-t">Send this message?</h3><p class="muted">We reply within two working days.</p><div class="ctas" style="justify-content:flex-start"><button class="btn primary" type="button">Send</button><button class="btn" type="button">Cancel</button></div></div>',
  Table: (g, name) => BLOCKS.table.render(Object.assign({}, BLOCKS.table.defaults, { variant: 'plain' }), 0, { g, name, link: hashLink }).replace(/^[\s\S]*?(<table)/, '$1').replace('</section>', ''),
  Badge: () => '<p><span class="badge">Open</span> <span class="badge quiet">Waitlist</span></p>',
  Tabs: () => '<div class="tabs" role="tablist" aria-label="Service type"><button role="tab" aria-selected="true" type="button">Websites</button><button role="tab" aria-selected="false" type="button">Care plans</button></div>',
};

function componentPreview(eng, S, name, opts = {}) {
  const h = head(eng, S, name);
  const draft = Object.hasOwn(DRAFT_PREVIEWS, name) ? DRAFT_PREVIEWS[name](eng, S) : null;
  const snippet = Object.hasOwn(SNIPPETS, name)
    ? SNIPPETS[name](gateChecks(eng, S), S.project || 'Sample studio')
    : '<p class="muted">No live preview for this component yet.</p>';
  return `${h.open}<style>:root{${h.style}}${siteCss(S, 0, h.t.dark)}body{padding:1.25rem}.site-footer{margin-top:0}${draft?.css || ''}</style></head>
<body class="${opts.showGate ? 'show-gate' : ''}">${draft?.html || snippet}${draft?.script ? `<script>${draft.script}</script>` : ''}</body></html>`;
}

module.exports = {
  PAGES, HOUSE_ACCENT, BLOCKS, MOTION_TEXT, sampleSite, exportSite, componentPreview, gateChecks, motionLevel,
  defaultLayouts, cleanLayouts, block, esc, SNIPPETS, DRAFT_PREVIEWS, COMPONENT_TYPES, BLOCK_DRAG_TYPE, MAX_BLOCKS, ASTRYX_BLOCKS,
};
