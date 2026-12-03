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

let S = Object.assign({}, studio.DEFAULT_STATE, { accent: site.HOUSE_ACCENT, project: '', customName: '', customAudience: '' });
let ui = { view: 'studio', page: 'home', width: 1280, showGate: true, panel: 'style', edit: false };
let layouts = site.defaultLayouts();
let selected = null;
let scrollY = 0;
let history = [];
let server = { library: null, project: '', projectName: '', hasMaster: false, libraryPath: '', pages: null };
let layoutsFromServer = false;
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (saved && saved.S && PRESETS[saved.S.preset]) S = Object.assign(S, saved.S);
  if (saved && saved.ui) ui = Object.assign(ui, saved.ui);
  if (saved && saved.layouts) layouts = site.cleanLayouts(saved.layouts);
} catch (_e) { /* storage blocked: defaults */ }

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify({ S, ui, layouts })); } catch (_e) { /* ignore */ }
}

function el(tag, attrs, children) {
  const node = document.createElement(tag);
  Object.entries(attrs || {}).forEach(([k, v]) => {
    if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v !== undefined && v !== null) node.setAttribute(k, v === true ? '' : v);
  });
  (children || []).forEach(c => c && node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
  return node;
}

function select(label, id, options, value, onChange) {
  return el('div', { class: 'field' }, [
    el('label', { for: id, text: label }),
    el('select', { id, onchange: e => onChange(e.target.value) }, options.map(([v, t]) => el('option', { value: v, selected: v === value, text: t }))),
  ]);
}

function textField(label, id, value, onChange, multi) {
  return el('div', { class: 'field' }, [
    el('label', { for: id, text: label }),
    el(multi ? 'textarea' : 'input', Object.assign({ id, rows: multi ? '3' : null, onchange: e => onChange(e.target.value) }, multi ? {} : { type: 'text', value: value || '' }), multi ? [value || ''] : []),
  ]);
}

// The Custom kind takes its name and audience from the brief.
function syncCustomKind() {
  const k = KINDS.find(x => x.id === 'custom');
  if (!k) return;
  k.name = S.customName || 'Custom';
  k.audience = S.customAudience || 'the audience you describe';
}

function set(patch, opts) {
  S = Object.assign({}, S, patch);
  syncCustomKind();
  persist();
  renderPanel();
  schedule(opts && opts.replay);
}

// ---------- layout editing ----------

function pageBlocks() { return layouts[ui.page]; }

function changeLayout(fn) {
  history.push(JSON.stringify(layouts));
  if (history.length > 50) history.shift();
  fn(pageBlocks());
  persist();
  renderPanel();
  schedule();
}

function undo() {
  if (!history.length) return;
  layouts = JSON.parse(history.pop());
  selected = null;
  persist();
  renderPanel();
  schedule();
}

function setPath(path, value) {
  const parts = path.split('.');
  const b = pageBlocks()[Number(parts[0])];
  if (!b) return;
  let obj = b.props;
  for (let i = 1; i < parts.length - 1; i++) obj = obj[parts[i]];
  const key = parts[parts.length - 1];
  if (obj && obj[key] !== value) changeLayout(() => { obj[key] = value; });
}

function onFrameMessage(m) {
  if (m.act === 'page' && site.PAGES.some(p => p.id === m.page)) { ui.page = m.page; selected = null; scrollY = 0; persist(); renderToolbar(); renderPanel(); schedule(true); }
  else if (m.act === 'scroll') scrollY = m.y;
  else if (m.act === 'select') { selected = m.index; ui.panel = 'blocks'; persist(); renderPanel(); markSelected(); }
  else if (m.act === 'edit') setPath(m.path, m.value);
  else if (m.act === 'insert' && site.BLOCKS[m.type]) { changeLayout(bs => bs.splice(m.index, 0, site.block(m.type))); selected = m.index; renderPanel(); }
  else if (m.act === 'move') moveBlock(m.from, m.to > m.from ? m.to - 1 : m.to);
  else if (m.act === 'up') moveBlock(m.index, m.index - 1);
  else if (m.act === 'down') moveBlock(m.index, m.index + 1);
  else if (m.act === 'duplicate') { changeLayout(bs => bs.splice(m.index + 1, 0, JSON.parse(JSON.stringify(bs[m.index])))); selected = m.index + 1; renderPanel(); }
  else if (m.act === 'remove') { changeLayout(bs => bs.splice(m.index, 1)); selected = null; renderPanel(); }
}

function moveBlock(from, to) {
  const n = pageBlocks().length;
  if (from === to || to < 0 || to >= n) return;
  changeLayout(bs => { const [b] = bs.splice(from, 1); bs.splice(to, 0, b); });
  selected = to;
  renderPanel();
}

function markSelected() {
  const doc = $('preview').contentDocument;
  if (!doc) return;
  doc.querySelectorAll('.block').forEach(b => b.classList.toggle('selected', Number(b.dataset.block) === selected));
}

// ---------- side panel ----------

function renderPanel() {
  const box = $('controls');
  const active = document.activeElement && document.activeElement.id;
  box.textContent = '';
  box.appendChild(el('div', { class: 'seg panel-tabs', role: 'group', 'aria-label': 'Panel' }, [
    el('button', { type: 'button', 'aria-pressed': String(ui.panel === 'style'), text: 'Style', onclick: () => { ui.panel = 'style'; persist(); renderPanel(); } }),
    el('button', { type: 'button', 'aria-pressed': String(ui.panel === 'blocks'), text: 'Blocks', onclick: () => { ui.panel = 'blocks'; persist(); renderPanel(); } }),
  ]));
  if (ui.panel === 'blocks') renderBlocksPanel(box); else renderStylePanel(box);
  box.appendChild(renderActions());
  if (active && active !== 'preview' && $(active)) $(active).focus();
}

function renderStylePanel(box) {
  box.appendChild(el('h2', { text: 'Brief' }));
  box.appendChild(el('div', { class: 'field' }, [
    el('label', { for: 'c-project', text: 'Project name' }),
    el('input', { id: 'c-project', type: 'text', value: S.project || server.projectName || '', oninput: e => { S.project = e.target.value; persist(); schedule(); } }),
  ]));
  box.appendChild(select('What you are building', 'c-kind', KINDS.map(k => [k.id, k.id === 'custom' ? 'Custom (describe it)' : k.name]), S.kind, v => {
    const k = KINDS.find(x => x.id === v);
    set({ kind: v, preset: k.preset, dials: k.dials.slice() });
  }));
  if (S.kind === 'custom') {
    box.appendChild(textField('What is it?', 'c-custom-name', S.customName, v => set({ customName: v.trim() })));
    box.appendChild(textField('Who is it for?', 'c-custom-aud', S.customAudience, v => set({ customAudience: v.trim() })));
  }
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
    const isMotion = d.id === 'motion';
    box.appendChild(el('div', { class: 'field dial' }, [
      el('label', { for: 'c-dial-' + d.id, text: d.name }),
      el('output', { for: 'c-dial-' + d.id, text: String(S.dials[i]) }),
      el('input', { id: 'c-dial-' + d.id, type: 'range', min: '1', max: '10', value: String(S.dials[i]), oninput: e => { const dials = S.dials.slice(); dials[i] = Number(e.target.value); set({ dials }, { replay: isMotion }); } }),
      el('small', { text: isMotion ? site.MOTION_TEXT[site.motionLevel(S.dials[i])] + ' ' + studio.tokens(eng, S).dur + 'ms.' : d.lo + ' to ' + d.hi }),
    ]));
    if (isMotion) box.appendChild(el('button', { type: 'button', class: 'btn small', text: 'Replay motion', onclick: () => { scrollY = 0; schedule(true); } }));
  });

  const checks = site.gateChecks(eng, S);
  box.appendChild(el('h2', { text: 'Review gate (live)' }));
  box.appendChild(el('ul', { class: 'checks' }, checks.map(c => el('li', {}, [
    el('span', { class: 'pill ' + c.state, text: LABEL[c.state] }),
    el('span', {}, [el('strong', { text: c.name }), el('span', { class: 'd', text: c.detail })]),
  ]))));
  if (checks.some(c => (c.id === 'button' || c.id === 'link') && c.state !== 'ok')) {
    const fix = eng.fixAccent(S.accent, PRESETS[S.preset][S.mode].bg);
    if (fix && fix !== S.accent) box.appendChild(el('button', { type: 'button', class: 'btn', text: 'Fix accent to ' + fix, onclick: () => set({ accent: fix }) }));
  }
}

function renderBlocksPanel(box) {
  box.appendChild(el('h2', { text: 'Add a block' }));
  box.appendChild(el('p', { class: 'small-hint', text: 'Drag a block onto the page, or press it to add it at the end.' }));
  const lib = server.library ? server.library.components : [];
  box.appendChild(el('ul', { class: 'palette' }, Object.entries(site.BLOCKS).map(([type, def]) => {
    const note = def.component && lib.find(c => c.name === def.component);
    return el('li', {}, [el('button', {
      type: 'button', class: 'palette-item', draggable: 'true',
      ondragstart: e => { e.dataTransfer.setData('text/plain', 'new:' + type); e.dataTransfer.effectAllowed = 'copy'; },
      onclick: () => { const n = pageBlocks().length; changeLayout(bs => bs.push(site.block(type))); selected = n; renderPanel(); },
    }, [el('strong', { text: def.name }), el('span', { text: def.component ? (note ? 'Library: ' + def.component : def.component) : 'Layout' })])]);
  })));

  const blocks = pageBlocks();
  box.appendChild(el('h2', { text: 'On this page' }));
  box.appendChild(el('ol', { class: 'outline' }, blocks.map((b, i) => el('li', {}, [
    el('button', { type: 'button', class: 'outline-item', 'aria-pressed': String(selected === i), text: site.BLOCKS[b.type].name + ': ' + (b.props.title || b.props.label || ''), onclick: () => { selected = i; renderPanel(); markSelected(); } }),
  ]))));

  const b = blocks[selected];
  if (!b) return;
  const def = site.BLOCKS[b.type];
  box.appendChild(el('h2', { text: 'Edit ' + def.name }));
  box.appendChild(select('Layout', 'b-variant', def.variants, b.props.variant, v => changeLayout(bs => { bs[selected].props.variant = v; })));
  def.fields.forEach(([key, label, kind]) => {
    box.appendChild(textField(label, 'b-' + key, b.props[key], v => setPath(selected + '.' + key, v), kind === 'textarea'));
    if ((key === 'primary' || key === 'secondary') && b.props[key + 'To'] !== undefined) {
      box.appendChild(select(label + ' goes to', 'b-' + key + 'To', site.PAGES.map(p => [p.id, p.name]), b.props[key + 'To'], v => changeLayout(bs => { bs[selected].props[key + 'To'] = v; })));
    }
  });
  if (def.items) {
    (b.props.items || []).forEach((it, j) => {
      const group = el('fieldset', { class: 'item' }, [el('legend', { text: 'Item ' + (j + 1) })]);
      def.items.forEach(([f, label]) => group.appendChild(textField(label, `b-item-${j}-${f}`, it[f], v => setPath(`${selected}.items.${j}.${f}`, v))));
      group.appendChild(el('button', { type: 'button', class: 'btn small', text: 'Remove item', onclick: () => changeLayout(bs => bs[selected].props.items.splice(j, 1)) }));
      box.appendChild(group);
    });
    box.appendChild(el('button', { type: 'button', class: 'btn small', text: 'Add item', onclick: () => changeLayout(bs => bs[selected].props.items.push(Object.fromEntries(def.items.map(([f, l]) => [f, l])))) }));
  }
  box.appendChild(el('div', { class: 'row' }, [
    el('button', { type: 'button', class: 'btn small', text: 'Move up', disabled: selected === 0, onclick: () => moveBlock(selected, selected - 1) }),
    el('button', { type: 'button', class: 'btn small', text: 'Move down', disabled: selected === blocks.length - 1, onclick: () => moveBlock(selected, selected + 1) }),
    el('button', { type: 'button', class: 'btn small', text: 'Duplicate', onclick: () => onFrameMessage({ act: 'duplicate', index: selected }) }),
    el('button', { type: 'button', class: 'btn small danger', text: 'Delete', onclick: () => onFrameMessage({ act: 'remove', index: selected }) }),
  ]));
}

function renderActions() {
  const actions = el('div', { class: 'actions' });
  actions.appendChild(el('h2', { text: 'Save' }));
  const noProject = !server.project;
  actions.appendChild(el('button', { type: 'button', class: 'btn primary', disabled: noProject, title: noProject ? 'Start the dashboard with --project to save' : '', text: server.hasMaster ? 'Update MASTER.md' : 'Save MASTER.md', onclick: saveMaster }));
  actions.appendChild(el('button', { type: 'button', class: 'btn', disabled: noProject, text: 'Save page layouts', onclick: savePages }));
  actions.appendChild(el('button', { type: 'button', class: 'btn', disabled: noProject, text: 'Export the 4 pages as HTML', onclick: exportPages }));
  actions.appendChild(el('button', { type: 'button', class: 'btn', text: 'Copy build prompt', onclick: copyPrompt }));
  actions.appendChild(el('button', { type: 'button', class: 'btn', text: 'Reset pages to the starter layout', onclick: () => { history.push(JSON.stringify(layouts)); layouts = site.defaultLayouts(); selected = null; persist(); renderPanel(); schedule(); } }));
  actions.appendChild(el('p', { class: 'status', id: 'status', role: 'status' }));
  return actions;
}

function current() {
  return Object.assign({}, S, { project: S.project || server.projectName || 'Sample studio' });
}

function say(text) { const s = $('status'); if (s) s.textContent = text; }

function post(url, body) {
  return window.fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then(r => r.json()).then(r => { if (r.error) throw new Error(r.error); return r; });
}

function saveMaster() {
  const text = studio.output(eng, Object.assign(current(), { tab: 'master' }));
  post('/api/master', { text }).then(r => { server.hasMaster = true; renderPanel(); say('Saved to ' + r.saved); }).catch(err => say('Not saved: ' + err.message));
}

function savePages() {
  post('/api/pages', { layouts }).then(r => say('Saved to ' + r.saved)).catch(err => say('Not saved: ' + err.message));
}

function exportPages() {
  post('/api/export', { files: site.exportSite(eng, current(), layouts) }).then(r => say('Exported to ' + r.saved)).catch(err => say('Not exported: ' + err.message));
}

function copyPrompt() {
  const text = studio.output(eng, Object.assign(current(), { tab: 'prompt' })) + '\n\nPage layouts: design-system/pages.json (save them from the dashboard first).';
  window.navigator.clipboard.writeText(text).then(() => say('Prompt copied. Paste it into Claude Code.'), () => say('Copy blocked by the browser.'));
}

// ---------- preview ----------

function renderToolbar() {
  $('pages').replaceChildren(...site.PAGES.map(p => el('button', { type: 'button', 'aria-pressed': String(ui.page === p.id), text: p.name, onclick: () => { ui.page = p.id; selected = null; scrollY = 0; persist(); renderToolbar(); renderPanel(); schedule(true); } })));
  $('widths').replaceChildren(...WIDTHS.map(([w, name]) => el('button', { type: 'button', 'aria-pressed': String(ui.width === w), text: name + ' ' + w, onclick: () => { ui.width = w; persist(); renderToolbar(); fit(); } })));
  const edit = $('edit-toggle');
  edit.setAttribute('aria-pressed', String(ui.edit));
  edit.textContent = ui.edit ? 'Done editing' : 'Edit page';
  $('undo').disabled = !history.length;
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
let replay = false;
function schedule(withMotion) {
  if (withMotion) replay = true;
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; renderPreview(); renderComponents(); renderToolbar(); });
}

function renderPreview() {
  if (ui.view !== 'studio') return;
  // Motion plays when the page or the motion dial changes, or on Replay; other edits keep the page still.
  const still = !replay;
  replay = false;
  $('preview').srcdoc = site.sampleSite(eng, current(), ui.page, { layouts, showGate: ui.showGate, edit: ui.edit, selected, scroll: still ? scrollY : 0, still });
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
  return window.fetch('/api/state').then(r => r.json()).then(data => {
    const changed = JSON.stringify(data) !== JSON.stringify(server);
    server = data;
    if (data.pages && !layoutsFromServer) {
      layoutsFromServer = true;
      layouts = site.cleanLayouts(data.pages);
      persist();
      schedule();
    }
    $('project-label').textContent = server.project ? 'Project: ' + server.project : 'No project folder (Save is off)';
    if (changed) { renderPanel(); renderComponents(true); }
  }).catch(() => { $('project-label').textContent = 'Dashboard server not reachable'; });
}

document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { ui.view = b.dataset.view; persist(); schedule(); renderComponents(true); }));
$('show-gate').addEventListener('change', e => { ui.showGate = e.target.checked; persist(); schedule(); });
$('edit-toggle').addEventListener('click', () => { ui.edit = !ui.edit; if (ui.edit) ui.panel = 'blocks'; else selected = null; persist(); renderPanel(); schedule(); });
$('undo').addEventListener('click', undo);
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); undo(); } });
window.addEventListener('message', e => {
  if (e.source !== $('preview').contentWindow) return;
  const d = e.data || {};
  if (d.studio) onFrameMessage(d.studio);
  else if (d.studioPage) onFrameMessage({ act: 'page', page: d.studioPage });
});
window.addEventListener('resize', fit);

syncCustomKind();
renderPanel();
renderToolbar();
schedule(true);
refresh();
window.setInterval(refresh, 3000);
