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
let future = [];
let lastKey = '';
let lastAt = 0;
let panelStale = false;
let server = { library: null, project: '', projectName: '', hasMaster: false, libraryPath: '', pages: null, siteThemes: [] };
let layoutLoaded = false;
let layoutChanged = false;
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

// A block text field that updates the preview as you type, without rebuilding the panel.
function liveField(label, id, value, path, multi) {
  return el('div', { class: 'field' }, [
    el('label', { for: id, text: label }),
    el(multi ? 'textarea' : 'input', Object.assign({ id, rows: multi ? '3' : null, oninput: e => { setPath(path, e.target.value, { key: 'field:' + path }); updateOutline(); } }, multi ? {} : { type: 'text', value: value || '' }), multi ? [value || ''] : []),
  ]);
}

function updateOutline() {
  document.querySelectorAll('.outline-item').forEach((b, i) => {
    const blk = pageBlocks()[i];
    if (blk) b.textContent = site.BLOCKS[blk.type].name + ': ' + (blk.props.title || blk.props.label || '');
  });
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

// quiet: keep the panel as it is (a dial or picker is being dragged) and only update its labels.
function set(patch, opts) {
  opts = opts || {};
  record(opts.key);
  S = Object.assign({}, S, patch);
  syncCustomKind();
  persist();
  if (opts.quiet) updateLive(); else renderPanel();
  schedule(opts.replay);
}

// ---------- undo and redo (style and blocks) ----------

function snapshot() { return JSON.stringify({ S, layouts }); }

// Call before a change. Repeats of the same key within a moment (one dial drag, one typing run) make one step.
function record(key) {
  const now = Date.now();
  const merge = key && key === lastKey && now - lastAt < 800;
  lastKey = key || '';
  lastAt = now;
  if (merge) return;
  history.push(snapshot());
  if (history.length > 80) history.shift();
  future = [];
}

function restore(json) {
  const d = JSON.parse(json);
  S = d.S;
  layoutChanged ||= JSON.stringify(layouts) !== JSON.stringify(d.layouts);
  layouts = d.layouts;
  lastKey = '';
  syncCustomKind();
  selected = null;
  persist();
  renderPanel();
  schedule();
}

function undo() {
  if (!history.length) return;
  future.push(snapshot());
  restore(history.pop());
}

function redo() {
  if (!future.length) return;
  history.push(snapshot());
  restore(future.pop());
}

// ---------- layout editing ----------

function pageBlocks() { return layouts[ui.page]; }

// opts.key merges repeats into one undo step; opts.keepPreview skips the re-render
// (text typed on the page is already showing there).
function changeLayout(fn, opts) {
  opts = opts || {};
  record(opts.key);
  fn(pageBlocks());
  layoutChanged = true;
  persist();
  if (!opts.keepPreview) schedule();
}

function setPath(path, value, opts) {
  const parts = path.split('.');
  const b = pageBlocks()[Number(parts[0])];
  if (!b) return;
  let obj = b.props;
  for (let i = 1; i < parts.length - 1; i++) obj = obj[parts[i]];
  const key = parts[parts.length - 1];
  if (obj && obj[key] !== value) changeLayout(() => { obj[key] = value; }, opts);
}

function addBlock(type, index = pageBlocks().length) {
  if (typeof type !== 'string' || !Object.hasOwn(site.BLOCKS, type) || !Number.isInteger(index)) return;
  if (pageBlocks().length >= site.MAX_BLOCKS) {
    say(`This page can hold ${site.MAX_BLOCKS} blocks. Remove one before adding another.`);
    return;
  }
  const fromLibrary = ui.view === 'components';
  ui.view = 'studio';
  ui.panel = 'blocks';
  ui.edit = true;
  selected = Math.max(0, Math.min(index, pageBlocks().length));
  changeLayout(blocks => blocks.splice(selected, 0, site.block(type)));
  renderPanel();
  renderToolbar();
  $('placement-status').textContent = `${site.BLOCKS[type].name} added to ${site.PAGES.find(page => page.id === ui.page).name}.`;
  if (fromLibrary) $('insert-' + type)?.focus();
}

function openBlocksPanel() {
  ui.view = 'studio';
  ui.panel = 'blocks';
  ui.edit = true;
  persist();
  renderPanel();
  renderToolbar();
  schedule();
}

function onFrameMessage(m) {
  if (m.act === 'page' && site.PAGES.some(p => p.id === m.page)) { ui.page = m.page; selected = null; scrollY = 0; persist(); renderToolbar(); renderPanel(); schedule(true); }
  else if (m.act === 'scroll') { scrollY = m.y; return; }
  else if (m.act === 'select') { selected = m.index; ui.panel = 'blocks'; persist(); renderPanel(); markSelected(); }
  else if (m.act === 'edit') { setPath(m.path, m.value, { keepPreview: true }); renderPanel(); }
  else if (m.act === 'undo') undo();
  else if (m.act === 'redo') redo();
  else if (m.act === 'insert') { addBlock(m.type, m.index); return; }
  else if (m.act === 'move') moveBlock(m.from, m.to > m.from ? m.to - 1 : m.to);
  else if (m.act === 'up') moveBlock(m.index, m.index - 1);
  else if (m.act === 'down') moveBlock(m.index, m.index + 1);
  else if (m.act === 'duplicate' && pageBlocks()[m.index]) {
    if (pageBlocks().length >= site.MAX_BLOCKS) {
      say(`This page can hold ${site.MAX_BLOCKS} blocks. Remove one before duplicating another.`);
      return;
    }
    changeLayout(bs => bs.splice(m.index + 1, 0, JSON.parse(JSON.stringify(bs[m.index]))));
    selected = m.index + 1;
    renderPanel();
  }
  else if (m.act === 'remove') { changeLayout(bs => bs.splice(m.index, 1)); selected = null; renderPanel(); }
  else return;
  renderToolbar();
}

function moveBlock(from, to) {
  const n = pageBlocks().length;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from === to || from < 0 || from >= n || to < 0 || to >= n) return;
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
    el('button', { id: 'blocks-tab', type: 'button', 'aria-pressed': String(ui.panel === 'blocks'), text: 'Page blocks', onclick: openBlocksPanel }),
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
    box.appendChild(textField('What is it?', 'c-custom-name', S.customName, v => set({ customName: v.trim() }, { quiet: true })));
    box.appendChild(textField('Who is it for?', 'c-custom-aud', S.customAudience, v => set({ customAudience: v.trim() }, { quiet: true })));
  }
  box.appendChild(select('Style preset', 'c-preset', Object.entries(PRESETS).map(([id, p]) => [id, p.name + ': ' + p.blurb]), S.preset, v => set({ preset: v, font: PRESETS[v].font })));
  box.appendChild(select('Fonts', 'c-font', FONTS.map(f => [f.id, f.name]), S.font, v => set({ font: v })));

  box.appendChild(el('h2', { text: 'Colour' }));
  box.appendChild(el('div', { class: 'field' }, [
    el('label', { for: 'c-accent', text: 'Accent' }),
    el('div', { class: 'accent-row' }, [
      el('input', { id: 'c-accent-pick', type: 'color', value: S.accent, 'aria-label': 'Pick the accent colour', oninput: e => set({ accent: e.target.value }, { quiet: true, key: 'accent' }) }),
      el('input', { id: 'c-accent', type: 'text', value: S.accent, onchange: e => { if (/^#?[0-9a-f]{6}$/i.test(e.target.value.trim())) set({ accent: '#' + e.target.value.trim().replace('#', '').toLowerCase() }, { quiet: true }); } }),
    ]),
  ]));
  box.appendChild(el('div', { class: 'field' }, [
    el('span', { class: 'label', text: 'Theme' }),
    el('div', { class: 'seg seg-wrap', role: 'group', 'aria-label': 'Theme' }, studio.MODES.map(([m, label]) => el('button', { type: 'button', 'aria-pressed': String(!S.siteTheme && S.mode === m), text: label, onclick: () => set({ mode: m, siteTheme: null }) }))),
  ]));
  const themes = server.siteThemes || [];
  if (themes.length) {
    const current = S.siteTheme ? themes.findIndex(t => t.name === S.siteTheme.name) : -1;
    box.appendChild(select('From my sites', 'c-site-theme', [['', 'None']].concat(themes.map((t, i) => [String(i), t.name + (t.kind === 'reference' ? ' (reference)' : '')])), current >= 0 ? String(current) : '', v => {
      const t = themes[Number(v)];
      if (v === '' || !t) { set({ siteTheme: null }); return; }
      set({ siteTheme: { name: t.name, bg: t.bg, surface: t.surface, text: t.text, muted: t.muted, border: t.border }, accent: t.accent });
    }));
    if (S.siteTheme && themes[current] && themes[current].kind === 'reference') box.appendChild(el('p', { class: 'hint', text: "Reference theme: someone else's colours. Use it to compare, not to ship." }));
  }

  box.appendChild(el('h2', { text: 'Dials' }));
  DIALS.forEach((d, i) => {
    const isMotion = d.id === 'motion';
    const id = 'c-dial-' + d.id;
    box.appendChild(el('div', { class: 'field dial' }, [
      el('label', { for: id, text: d.name }),
      el('output', { id: id + '-out', for: id, text: String(S.dials[i]) }),
      // Dragging only updates the labels and the preview; rebuilding the panel here would drop the slider mid-drag.
      el('input', {
        id, type: 'range', min: '1', max: '10', value: String(S.dials[i]),
        oninput: e => { const dials = S.dials.slice(); dials[i] = Number(e.target.value); set({ dials }, { quiet: true, key: id }); },
        onchange: () => { if (isMotion) { scrollY = 0; schedule(true); } },
      }),
      el('small', { id: id + '-hint', text: dialHint(d, i) }),
    ]));
    if (isMotion) box.appendChild(el('button', { type: 'button', class: 'btn small', text: 'Replay motion', onclick: () => { scrollY = 0; schedule(true); } }));
  });

  box.appendChild(el('h2', { text: 'Review gate (live)' }));
  box.appendChild(el('div', { id: 'gate-box' }));
  renderGate();
}

function dialHint(d, i) {
  return d.id === 'motion' ? site.MOTION_TEXT[site.motionLevel(S.dials[i])] + ' ' + studio.tokens(eng, S).dur + 'ms.' : d.lo + ' to ' + d.hi;
}

function renderGate() {
  const box = $('gate-box');
  if (!box) return;
  const checks = site.gateChecks(eng, S);
  const nodes = [el('ul', { class: 'checks' }, checks.map(c => el('li', {}, [
    el('span', { class: 'pill ' + c.state, text: LABEL[c.state] }),
    el('span', {}, [el('strong', { text: c.name }), el('span', { class: 'd', text: c.detail })]),
  ])))];
  if (checks.some(c => (c.id === 'button' || c.id === 'link') && c.state !== 'ok')) {
    const fix = eng.fixAccent(S.accent, studio.tokens(eng, S).pal.bg);
    if (fix && fix !== S.accent) nodes.push(el('button', { type: 'button', class: 'btn', text: 'Fix accent to ' + fix, onclick: () => set({ accent: fix }, { quiet: true }) }));
  }
  box.replaceChildren(...nodes);
}

// Labels that follow a quiet change, so the controls being used stay in place.
function updateLive() {
  DIALS.forEach((d, i) => {
    const out = $('c-dial-' + d.id + '-out');
    if (out) out.textContent = String(S.dials[i]);
    const hint = $('c-dial-' + d.id + '-hint');
    if (hint) hint.textContent = dialHint(d, i);
  });
  ['c-accent', 'c-accent-pick'].forEach(id => { const f = $(id); if (f && document.activeElement !== f) f.value = S.accent; });
  renderGate();
}

function libraryBlockType(note) {
  return note.status === 'retired' ? undefined : site.COMPONENT_TYPES.get(note.name);
}

function paletteButton(type, label, detail) {
  return el('li', {}, [el('button', {
    id: 'insert-' + type,
    type: 'button', class: 'palette-item', draggable: 'true', 'aria-label': 'Add ' + label,
    ondragstart: e => {
      if (!ui.edit) { e.preventDefault(); openBlocksPanel(); return; }
      e.dataTransfer.setData(site.BLOCK_DRAG_TYPE, 'new:' + type);
      e.dataTransfer.effectAllowed = 'copy';
    },
    onclick: () => addBlock(type),
  }, [el('strong', { text: label }), detail ? el('span', { text: detail }) : null])]);
}

function renderBlocksPanel(box) {
  box.appendChild(el('h2', { text: 'Components' }));
  box.appendChild(el('p', { class: 'small-hint', text: 'Drag onto the page to place a component, or select it to add it at the end.' }));
  const notes = new Map((server.library?.components || []).map(note => [note.name, note]));
  const available = [...site.COMPONENT_TYPES.keys()].sort().map(name => notes.get(name) || { name });
  const entries = available.filter(libraryBlockType).map(note => paletteButton(libraryBlockType(note), note.name, note.status === 'draft' ? 'Draft' : ''));
  if (entries.length) box.appendChild(el('ul', { class: 'palette' }, entries));
  else box.appendChild(el('p', { class: 'small-hint', text: 'No placeable components in this library.' }));

  const extra = Object.entries(site.BLOCKS).filter(([type, def]) => !def.astryx && (!def.component || site.COMPONENT_TYPES.get(def.component) !== type));
  box.appendChild(el('h2', { text: 'Layout blocks' }));
  box.appendChild(el('ul', { class: 'palette' }, extra.map(([type, def]) => paletteButton(type, def.name))));

  box.appendChild(el('h2', { text: 'Astryx components' }));
  box.appendChild(el('p', { class: 'small-hint', text: 'Real Astryx components from its Storybook, coloured by your theme. Select one on the page to pick another story.' }));
  box.appendChild(el('ul', { class: 'palette' }, Object.entries(site.ASTRYX_BLOCKS).map(([type, def]) => paletteButton(type, def.name, def.variants.length + (def.variants.length === 1 ? ' story' : ' stories')))));

  const blocks = pageBlocks();
  box.appendChild(el('h2', { text: 'On this page' }));
  box.appendChild(el('ol', { class: 'outline' }, blocks.map((b, i) => el('li', {}, [
    el('button', { type: 'button', class: 'outline-item', 'aria-pressed': String(selected === i), text: site.BLOCKS[b.type].name + ': ' + (b.props.title || b.props.label || ''), onclick: () => { selected = i; renderPanel(); markSelected(); } }),
  ]))));

  const b = blocks[selected];
  if (!b) return;
  const def = site.BLOCKS[b.type];
  box.appendChild(el('h2', { text: 'Edit ' + def.name }));
  if (def.astryx) box.appendChild(el('p', { class: 'small-hint', text: 'Astryx ' + def.astryx + ', in your theme.' }));
  if (def.variants.length > 1) box.appendChild(select(def.astryx ? 'Storybook story' : 'Layout', 'b-variant', def.variants, b.props.variant, v => { changeLayout(bs => { bs[selected].props.variant = v; }); renderPanel(); }));
  def.fields.forEach(([key, label, kind]) => {
    if (kind === 'page') {
      box.appendChild(select(label, 'b-' + key, site.PAGES.map(p => [p.id, p.name]), b.props[key], v => { changeLayout(bs => { bs[selected].props[key] = v; }); renderPanel(); }));
      return;
    }
    box.appendChild(liveField(label, 'b-' + key, b.props[key], selected + '.' + key, kind === 'textarea'));
    if ((key === 'primary' || key === 'secondary') && b.props[key + 'To'] !== undefined) {
      box.appendChild(select(label + ' goes to', 'b-' + key + 'To', site.PAGES.map(p => [p.id, p.name]), b.props[key + 'To'], v => { changeLayout(bs => { bs[selected].props[key + 'To'] = v; }); renderPanel(); }));
    }
  });
  if (def.items) {
    (b.props.items || []).forEach((it, j) => {
      const group = el('fieldset', { class: 'item' }, [el('legend', { text: 'Item ' + (j + 1) })]);
      def.items.forEach(([f, label]) => group.appendChild(liveField(label, `b-item-${j}-${f}`, it[f], `${selected}.items.${j}.${f}`)));
      group.appendChild(el('button', { type: 'button', class: 'btn small', text: 'Remove item', onclick: () => { changeLayout(bs => bs[selected].props.items.splice(j, 1)); renderPanel(); } }));
      box.appendChild(group);
    });
    box.appendChild(el('button', { type: 'button', class: 'btn small', text: 'Add item', onclick: () => { changeLayout(bs => bs[selected].props.items.push(Object.fromEntries(def.items.map(([f, l]) => [f, l])))); renderPanel(); } }));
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
  actions.appendChild(el('button', { type: 'button', class: 'btn', text: 'Reset pages to the starter layout', onclick: () => { record(); layoutChanged = true; layouts = site.defaultLayouts(); selected = null; persist(); renderPanel(); schedule(); } }));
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
  $('redo').disabled = !future.length;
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

// A still render loads in the hidden frame and swaps in once it is ready, so edits never flash.
// While one is loading, newer changes wait and the latest one renders next.
let loading = false;
let again = false;
function renderPreview() {
  if (ui.view !== 'studio') return;
  if (loading) { again = true; return; }
  // Motion plays when the page or the motion dial changes, or on Replay; other edits keep the page still.
  const still = !replay;
  replay = false;
  const front = $('preview');
  const html = site.sampleSite(eng, current(), ui.page, { layouts, showGate: ui.showGate, edit: ui.edit, selected, scroll: still ? scrollY : 0, still });
  fit();
  if (!still) { front.srcdoc = html; return; }
  const back = $('frame-wrap').querySelector('iframe.back');
  loading = true;
  back.onload = () => {
    back.onload = null;
    [['id', 'preview'], ['title', front.title]].forEach(([k, v]) => { back.setAttribute(k, v); });
    back.removeAttribute('aria-hidden');
    back.removeAttribute('tabindex');
    back.classList.remove('back');
    front.removeAttribute('id');
    front.title = '';
    front.setAttribute('aria-hidden', 'true');
    front.setAttribute('tabindex', '-1');
    front.classList.add('back');
    loading = false;
    if (again) { again = false; renderPreview(); }
  };
  back.srcdoc = html;
}

let lastLibrary = '';
async function copySnippet({ code, prefix }, status) {
  try {
    await window.navigator.clipboard.writeText(code);
    status.textContent = `Copied ${prefix}.`;
  } catch (_err) {
    status.textContent = 'Clipboard unavailable. Use Download VS Code snippets.';
  }
}

function snippetAction(snippet) {
  const status = el('span', { class: 'hint', role: 'status' });
  return el('div', { class: 'snippet-action' }, [
    el('button', { type: 'button', class: 'btn', text: `Copy ${snippet.prefix}`, onclick: () => copySnippet(snippet, status) }),
    status,
  ]);
}

function downloadSnippets() {
  const snippets = server.library?.vscodeSnippets;
  if (!snippets || !Object.keys(snippets).length) return;
  const blob = new window.Blob([JSON.stringify(snippets, null, 2) + '\n'], { type: 'application/json' });
  const url = window.URL.createObjectURL(blob);
  const link = el('a', { href: url, download: 'webdev-components.code-snippets' });
  link.click();
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  $('snippet-status').textContent = 'Download started for webdev-components.code-snippets.';
}

function renderComponents(force) {
  if (ui.view !== 'components') return;
  const lib = server.library;
  const key = JSON.stringify([lib, S, ui.showGate]);
  if (!force && key === lastLibrary) return;
  lastLibrary = key;
  $('library-hint').textContent = lib
    ? lib.components.length + ' components from ' + server.libraryPath + '. Edit a note in Obsidian and it updates here within a few seconds.'
    : 'No component library connected. Start the dashboard with --library pointing at your vault\'s "Webdev Component Library" folder.';
  $('library-actions').hidden = !Object.keys(lib?.vscodeSnippets || {}).length;
  $('library-errors').replaceChildren(...(lib ? lib.errors : []).map(e => el('li', { text: e })));
  $('components').replaceChildren(...(lib ? lib.components : []).map(c => el('article', { class: WIDE.includes(c.name) ? 'comp wide' : 'comp' }, [
    el('header', {}, [el('h3', { text: c.name }), el('span', { class: 'tag ' + c.status, text: c.status }), el('span', { class: 'tag', text: c.category })]),
    el('iframe', {
      ...(Object.hasOwn(site.DRAFT_PREVIEWS, c.name) ? { class: 'draft-preview', sandbox: 'allow-scripts' } : {}),
      title: c.name + ' preview',
      srcdoc: site.componentPreview(eng, current(), c.name, { showGate: ui.showGate }),
    }),
    el('dl', {}, [
      el('dt', { text: 'Astryx' }), el('dd', { text: (c.astryx || []).join(', ') }),
      el('dt', { text: 'HTML' }), el('dd', { text: c.static || '' }),
      el('dt', { text: 'Variants' }), el('dd', { text: (c.variants || []).join(', ') }),
      el('dt', { text: 'Rules' }), el('dd', { text: (c.rules || []).join(' ') }),
    ]),
    el('div', { class: 'component-snippets' }, [
      libraryBlockType(c) && el('button', { type: 'button', class: 'btn', text: `Add to ${site.PAGES.find(page => page.id === ui.page).name}`, onclick: () => addBlock(libraryBlockType(c)) }),
      ...(c.snippets || []).map(snippetAction),
    ].filter(Boolean)),
    el('a', { href: 'obsidian://open?path=' + encodeURIComponent(c.path), text: 'Open in Obsidian' }),
  ])));
}

function refresh() {
  return window.fetch('/api/state').then(r => r.json()).then(data => {
    const changed = JSON.stringify(data) !== JSON.stringify(server);
    server = data;
    if (!layoutLoaded && data.pages && !layoutChanged) {
      layouts = site.cleanLayouts(data.pages);
      persist();
      schedule();
    }
    layoutLoaded = true;
    $('project-label').textContent = server.project ? 'Project: ' + server.project : 'No project folder (Save is off)';
    if (changed) {
      if ($('controls').contains(document.activeElement)) panelStale = true; else renderPanel();
      renderComponents(true);
    }
  }).catch(() => { $('project-label').textContent = 'Dashboard server not reachable'; });
}

document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { ui.view = b.dataset.view; persist(); schedule(); renderComponents(true); }));
$('download-snippets').addEventListener('click', downloadSnippets);
$('show-gate').addEventListener('change', e => { ui.showGate = e.target.checked; persist(); schedule(); });
$('edit-toggle').addEventListener('click', () => {
  if (!ui.edit) { openBlocksPanel(); return; }
  ui.edit = false;
  ui.panel = 'style';
  selected = null;
  persist();
  renderPanel();
  renderToolbar();
  schedule();
});
$('undo').addEventListener('click', undo);
$('redo').addEventListener('click', redo);
// A library update that arrived while a control was in use is shown once you leave the panel.
$('controls').addEventListener('focusout', () => window.setTimeout(() => {
  if (panelStale && !$('controls').contains(document.activeElement)) { panelStale = false; renderPanel(); }
}, 0));
document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (!(e.metaKey || e.ctrlKey) || (k !== 'z' && k !== 'y') || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  e.preventDefault();
  if (e.shiftKey || k === 'y') redo(); else undo();
});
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
