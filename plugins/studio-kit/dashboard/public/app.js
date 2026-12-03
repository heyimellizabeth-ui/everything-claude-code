'use strict';
/* global document, window, requestAnimationFrame */
// Browser side of the design dashboard. Loaded through the bundle in server.js,
// so it requires the same engine and site files the tests use.
const { jsEngine: eng } = require('../engine/color');
const { KINDS, FONTS, PRESETS, DIALS } = require('../engine/data');
const studio = require('../engine/studio');
const site = require('../site');

const KEY = 'studio-dashboard';
const WIDTHS = [[360, 'Phone'], [768, 'Tablet'], [1280, 'Desktop']];
const LABEL = { ok: 'Pass', warn: 'Check', bad: 'Fail' };
const WIDE = ['Header', 'Navigation', 'Footer', 'Hero', 'Table', 'Form'];
const $ = id => document.getElementById(id);

let S = Object.assign({}, studio.DEFAULT_STATE, { accent: site.HOUSE_ACCENT, project: '' });
let ui = { view: 'studio', page: 'home', width: 1280, showGate: true };
let server = { library: null, project: '', projectName: '', hasMaster: false, libraryPath: '' };
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (saved && saved.S && PRESETS[saved.S.preset]) S = Object.assign(S, saved.S);
  if (saved && saved.ui) ui = Object.assign(ui, saved.ui);
} catch (_e) { /* storage blocked: defaults */ }

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify({ S, ui })); } catch (_e) { /* ignore */ }
}

function el(tag, attrs, children) {
  const node = document.createElement(tag);
  Object.entries(attrs || {}).forEach(([k, v]) => {
    if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v !== undefined) node.setAttribute(k, v === true ? '' : v);
  });
  (children || []).forEach(c => node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
  return node;
}

function select(label, id, options, value, onChange) {
  return el('div', { class: 'field' }, [
    el('label', { for: id, text: label }),
    el('select', { id, onchange: e => onChange(e.target.value) }, options.map(([v, t]) => el('option', { value: v, selected: v === value, text: t }))),
  ]);
}

function set(patch) {
  S = Object.assign({}, S, patch);
  persist();
  renderControls();
  schedule();
}

function renderControls() {
  const box = $('controls');
  const active = document.activeElement && document.activeElement.id;
  box.textContent = '';
  box.appendChild(el('h2', { text: 'Brief' }));
  box.appendChild(el('div', { class: 'field' }, [
    el('label', { for: 'c-project', text: 'Project name' }),
    el('input', { id: 'c-project', type: 'text', value: S.project || server.projectName || '', oninput: e => { S.project = e.target.value; persist(); schedule(); } }),
  ]));
  box.appendChild(select('What you are building', 'c-kind', KINDS.map(k => [k.id, k.name]), S.kind, v => {
    const k = KINDS.find(x => x.id === v);
    set({ kind: v, preset: k.preset, dials: k.dials.slice() });
  }));
  box.appendChild(select('Style preset', 'c-preset', Object.entries(PRESETS).map(([id, p]) => [id, p.name + ': ' + p.blurb]), S.preset, v => set({ preset: v, font: PRESETS[v].font })));
  box.appendChild(select('Fonts', 'c-font', FONTS.map(f => [f.id, f.name]), S.font, v => set({ font: v })));

  box.appendChild(el('h2', { text: 'Colour' }));
  box.appendChild(el('div', { class: 'field' }, [
    el('label', { for: 'c-accent', text: 'Accent' }),
    el('div', { class: 'accent-row' }, [
      el('input', { id: 'c-accent-pick', type: 'color', value: S.accent, 'aria-label': 'Pick the accent colour', oninput: e => set({ accent: e.target.value }) }),
      el('input', { id: 'c-accent', type: 'text', value: S.accent, onchange: e => { if (/^#?[0-9a-f]{6}$/i.test(e.target.value.trim())) set({ accent: '#' + e.target.value.trim().replace('#', '').toLowerCase() }); } }),
    ]),
  ]));
  box.appendChild(el('div', { class: 'field' }, [
    el('span', { class: 'label', text: 'Theme' }),
    el('div', { class: 'seg', role: 'group', 'aria-label': 'Theme' }, ['light', 'dark'].map(m => el('button', { type: 'button', 'aria-pressed': String(S.mode === m), text: m === 'light' ? 'Light' : 'Dark', onclick: () => set({ mode: m }) }))),
  ]));

  box.appendChild(el('h2', { text: 'Dials' }));
  DIALS.forEach((d, i) => {
    box.appendChild(el('div', { class: 'field dial' }, [
      el('label', { for: 'c-dial-' + d.id, text: d.name }),
      el('output', { for: 'c-dial-' + d.id, text: String(S.dials[i]) }),
      el('input', { id: 'c-dial-' + d.id, type: 'range', min: '1', max: '10', value: String(S.dials[i]), oninput: e => { const dials = S.dials.slice(); dials[i] = Number(e.target.value); set({ dials }); } }),
      el('small', { text: d.lo + ' to ' + d.hi }),
    ]));
  });

  const checks = site.gateChecks(eng, S);
  box.appendChild(el('h2', { text: 'Review gate (live)' }));
  box.appendChild(el('ul', { class: 'checks' }, checks.map(c => el('li', {}, [
    el('span', { class: 'pill ' + c.state, text: LABEL[c.state] }),
    el('span', {}, [el('strong', { text: c.name }), el('span', { class: 'd', text: c.detail })]),
  ]))));
  const actions = el('div', { class: 'actions' });
  if (checks.some(c => (c.id === 'button' || c.id === 'link') && c.state !== 'ok')) {
    const fix = eng.fixAccent(S.accent, PRESETS[S.preset][S.mode].bg);
    if (fix && fix !== S.accent) actions.appendChild(el('button', { type: 'button', class: 'btn', text: 'Fix accent to ' + fix, onclick: () => set({ accent: fix }) }));
  }
  actions.appendChild(el('button', { type: 'button', class: 'btn primary', disabled: !server.project, title: server.project ? '' : 'Start the dashboard with --project to save', text: server.hasMaster ? 'Update MASTER.md' : 'Save MASTER.md', onclick: saveMaster }));
  actions.appendChild(el('button', { type: 'button', class: 'btn', text: 'Copy build prompt', onclick: copyPrompt }));
  actions.appendChild(el('p', { class: 'status', id: 'status', role: 'status' }));
  box.appendChild(actions);
  if (active && $(active)) $(active).focus();
}

function current() {
  return Object.assign({}, S, { project: S.project || server.projectName || 'Sample studio' });
}

function say(text) { const s = $('status'); if (s) s.textContent = text; }

function saveMaster() {
  const text = studio.output(eng, Object.assign(current(), { tab: 'master' }));
  fetch('/api/master', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
    .then(r => r.json())
    .then(r => { if (r.error) throw new Error(r.error); server.hasMaster = true; renderControls(); say('Saved to ' + r.saved); })
    .catch(err => say('Not saved: ' + err.message));
}

function copyPrompt() {
  const text = studio.output(eng, Object.assign(current(), { tab: 'prompt' }));
  navigator.clipboard.writeText(text).then(() => say('Prompt copied. Paste it into Claude Code.'), () => say('Copy blocked by the browser.'));
}

function renderToolbar() {
  $('pages').replaceChildren(...site.PAGES.map(p => el('button', { type: 'button', 'aria-pressed': String(ui.page === p.id), text: p.name, onclick: () => { ui.page = p.id; persist(); renderToolbar(); schedule(); } })));
  $('widths').replaceChildren(...WIDTHS.map(([w, name]) => el('button', { type: 'button', 'aria-pressed': String(ui.width === w), text: name + ' ' + w, onclick: () => { ui.width = w; persist(); renderToolbar(); fit(); } })));
  $('show-gate').checked = ui.showGate;
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === ui.view)));
  $('view-studio').hidden = ui.view !== 'studio';
  $('view-components').hidden = ui.view !== 'components';
}

function fit() {
  const stage = $('stage'), wrap = $('frame-wrap');
  const avail = stage.clientWidth - 32;
  const scale = Math.min(1, avail / ui.width);
  const height = Math.max(480, window.innerHeight - 190);
  wrap.style.width = ui.width + 'px';
  wrap.style.height = Math.round(height / scale) + 'px';
  wrap.style.transform = 'scale(' + scale + ')';
  stage.style.height = (height + 32) + 'px';
}

let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; renderPreview(); renderComponents(); });
}

function renderPreview() {
  if (ui.view !== 'studio') return;
  $('preview').srcdoc = site.sampleSite(eng, current(), ui.page, { showGate: ui.showGate });
  fit();
}

let lastLibrary = '';
function renderComponents(force) {
  if (ui.view !== 'components') return;
  const lib = server.library;
  const key = JSON.stringify([lib, S, ui.showGate]);
  if (!force && key === lastLibrary) return;
  lastLibrary = key;
  $('library-hint').textContent = lib
    ? lib.components.length + ' components from ' + server.libraryPath + '. Edit a note in Obsidian and it updates here within a few seconds.'
    : 'No component library connected. Start the dashboard with --library pointing at your vault\'s "Webdev Component Library" folder.';
  $('library-errors').replaceChildren(...(lib ? lib.errors : []).map(e => el('li', { text: e })));
  $('components').replaceChildren(...(lib ? lib.components : []).map(c => el('article', { class: WIDE.includes(c.name) ? 'comp wide' : 'comp' }, [
    el('header', {}, [el('h3', { text: c.name }), el('span', { class: 'tag ' + c.status, text: c.status }), el('span', { class: 'tag', text: c.category })]),
    el('iframe', { title: c.name + ' preview', srcdoc: site.componentPreview(eng, current(), c.name, { showGate: ui.showGate }) }),
    el('dl', {}, [
      el('dt', { text: 'Astryx' }), el('dd', { text: (c.astryx || []).join(', ') }),
      el('dt', { text: 'HTML' }), el('dd', { text: c.static || '' }),
      el('dt', { text: 'Variants' }), el('dd', { text: (c.variants || []).join(', ') }),
      el('dt', { text: 'Rules' }), el('dd', { text: (c.rules || []).join(' ') }),
    ]),
    el('a', { href: 'obsidian://open?path=' + encodeURIComponent(c.path), text: 'Open in Obsidian' }),
  ])));
}

function refresh() {
  return fetch('/api/state').then(r => r.json()).then(data => {
    const changed = JSON.stringify(data) !== JSON.stringify(server);
    server = data;
    $('project-label').textContent = server.project ? 'Project: ' + server.project : 'No project folder (Save is off)';
    if (changed) { renderControls(); renderComponents(true); schedule(); }
  }).catch(() => { $('project-label').textContent = 'Dashboard server not reachable'; });
}

document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { ui.view = b.dataset.view; persist(); renderToolbar(); schedule(); renderComponents(true); }));
$('show-gate').addEventListener('change', e => { ui.showGate = e.target.checked; persist(); schedule(); });
window.addEventListener('message', e => {
  const page = e.data && e.data.studioPage;
  if (page && site.PAGES.some(p => p.id === page)) { ui.page = page; persist(); renderToolbar(); schedule(); }
});
window.addEventListener('resize', fit);

renderControls();
renderToolbar();
schedule();
refresh();
setInterval(refresh, 3000);
