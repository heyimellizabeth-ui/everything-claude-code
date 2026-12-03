#!/usr/bin/env node
'use strict';

/**
 * Design dashboard: a local web page with the studio controls beside a live,
 * multi-page sample site, the review gate and the vault component library.
 *
 * Usage:
 *   node dashboard/server.js [--project <dir>] [--library <dir>] [--port 4477]
 *
 * --project  folder of the site you are designing; saves go to its design-system/ folder
 *            (MASTER.md, pages.json and preview/*.html)
 * --library  the vault's "Webdev Component Library" folder (or set STUDIO_LIBRARY)
 *
 * Listens on 127.0.0.1 only. No dependencies, no build step.
 */

const fs = require('fs');
const http = require('http');
const path = require('path');
const { readLibrary, buildVSCodeSnippets, parseFrontMatter } = require('../scripts/lib/component-library');
const { cleanLayouts } = require('./site');

const HERE = __dirname;
const MODULES = ['engine/color.js', 'engine/data.js', 'engine/studio.js', 'draft-previews.js', 'component-blocks.js', 'draft-blocks.js', 'astryx-snapshot.js', 'astryx-blocks.js', 'site.js', 'public/app.js'];
const MAX_BODY = 2 * 1024 * 1024;
const EXPORT_FILES = new Set(['index.html', 'about.html', 'services.html', 'contact.html']);

function parseArgs(argv) {
  const opts = { port: 4477, project: '', library: process.env.STUDIO_LIBRARY || '', sites: process.env.STUDIO_SITES || '' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const v = argv[i + 1];
    if (a === '--port') { opts.port = Number(v); i++; }
    else if (a === '--project') { opts.project = v ? path.resolve(v) : ''; i++; }
    else if (a === '--library') { opts.library = v ? path.resolve(v) : ''; i++; }
    else if (a === '--sites') { opts.sites = v ? path.resolve(v) : ''; i++; }
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (!Number.isInteger(opts.port) || opts.port < 0 || opts.port > 65535) throw new Error('--port needs a number');
  return opts;
}

// Wraps the CommonJS files in a tiny module loader so the browser runs the same code as Node.
function bundle() {
  const parts = MODULES.map(rel => {
    const id = rel.replace(/\.js$/, '');
    const src = fs.readFileSync(path.join(HERE, rel), 'utf8');
    return `${JSON.stringify(id)}: function (module, exports, require) {\n${src}\n}`;
  });
  return `(function () {
var defs = {${parts.join(',\n')}};
var cache = {};
function resolve(from, req) {
  var base = from.split('/').slice(0, -1);
  req.replace(/\\.js$/, '').split('/').forEach(function (p) { if (p === '..') base.pop(); else if (p !== '.') base.push(p); });
  return base.join('/');
}
function load(id) {
  if (cache[id]) return cache[id].exports;
  if (!defs[id]) throw new Error('Module not found: ' + id);
  var module = cache[id] = { exports: {} };
  defs[id](module, module.exports, function (req) { return load(resolve(id, req)); });
  return module.exports;
}
load('public/app');
})();`;
}

// Site themes: notes in the vault's "Webdev Site Library" (written by the site-library skill) whose
// front matter has theme-bg, theme-surface, theme-text, theme-muted, theme-border and theme-accent.
// Only six-digit hex colours are accepted, so a note cannot inject CSS into the preview.
const THEME_FIELDS = ['bg', 'surface', 'text', 'muted', 'border', 'accent'];
function sitesFolder(opts) {
  if (opts.sites) return opts.sites;
  if (!opts.library) return '';
  const guess = path.join(path.dirname(opts.library), 'Webdev Site Library');
  return fs.existsSync(guess) ? guess : '';
}
function readSiteThemes(dir) {
  if (!dir) return [];
  let files;
  try { files = fs.readdirSync(dir); } catch (_e) { return []; }
  const themes = [];
  for (const file of files.filter(f => f.endsWith('.md')).sort()) {
    let parsed;
    try { parsed = parseFrontMatter(fs.readFileSync(path.join(dir, file), 'utf8')); } catch (_e) { continue; }
    const d = parsed && parsed.data;
    if (!d || d.type !== 'site') continue;
    const theme = { name: String(d.name || path.basename(file, '.md')).slice(0, 80), kind: ['own', 'client', 'reference'].includes(d.kind) ? d.kind : 'own' };
    if (!THEME_FIELDS.every(k => {
      const value = d['theme-' + k];
      return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
    })) continue;
    for (const k of THEME_FIELDS) theme[k] = d['theme-' + k].toLowerCase();
    themes.push(theme);
  }
  return themes.slice(0, 60);
}

function state(opts) {
  const sites = sitesFolder(opts);
  const out = { project: '', projectName: '', hasMaster: false, library: null, libraryPath: opts.library || '', sitesPath: sites, siteThemes: readSiteThemes(sites) };
  if (opts.project) {
    out.project = opts.project;
    out.projectName = path.basename(opts.project);
    out.hasMaster = fs.existsSync(path.join(opts.project, 'design-system', 'MASTER.md'));
    const pagesFile = path.join(opts.project, 'design-system', 'pages.json');
    if (fs.existsSync(pagesFile)) {
      try { out.pages = cleanLayouts(JSON.parse(fs.readFileSync(pagesFile, 'utf8')).pages); } catch (_e) { out.pages = null; }
    }
  }
  if (opts.library && fs.existsSync(opts.library)) {
    const { components, errors } = readLibrary(opts.library);
    out.library = {
      components: components.map(c => ({ ...c, path: path.join(opts.library, c.file) })),
      errors,
      vscodeSnippets: buildVSCodeSnippets(components),
    };
  }
  return out;
}

function send(res, status, type, body) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(body);
}

// Only answer requests addressed to this computer, so a web page cannot reach the API by DNS rebinding.
function localHost(req) {
  return /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host || '');
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  return !origin || origin === `http://${req.headers.host}`;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error('Body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function createServer(opts) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (!localHost(req)) return send(res, 403, 'text/plain', 'Forbidden host');
    try {
      if (req.method === 'GET' && url.pathname === '/') return send(res, 200, 'text/html; charset=utf-8', fs.readFileSync(path.join(HERE, 'public', 'index.html')));
      if (req.method === 'GET' && url.pathname === '/app.css') return send(res, 200, 'text/css; charset=utf-8', fs.readFileSync(path.join(HERE, 'public', 'app.css')));
      if (req.method === 'GET' && url.pathname === '/app.js') return send(res, 200, 'text/javascript; charset=utf-8', bundle());
      if (req.method === 'GET' && url.pathname === '/api/state') return send(res, 200, 'application/json', JSON.stringify(state(opts)));
      if (req.method === 'POST' && url.pathname.startsWith('/api/')) {
        if (!sameOrigin(req)) return send(res, 403, 'application/json', JSON.stringify({ error: 'Cross-origin request refused' }));
        if (!opts.project) return send(res, 400, 'application/json', JSON.stringify({ error: 'Start the dashboard with --project to save' }));
        const body = JSON.parse(await readBody(req));
        const dir = path.join(opts.project, 'design-system');
        const bad = msg => send(res, 400, 'application/json', JSON.stringify({ error: msg }));
        if (url.pathname === '/api/master') {
          if (typeof body.text !== 'string' || !body.text.startsWith('# Design System')) return bad('Not a MASTER.md text');
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(path.join(dir, 'MASTER.md'), body.text);
          return send(res, 200, 'application/json', JSON.stringify({ saved: path.join(dir, 'MASTER.md') }));
        }
        if (url.pathname === '/api/pages') {
          if (!body.layouts || typeof body.layouts !== 'object') return bad('No page layouts');
          const file = path.join(dir, 'pages.json');
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(file, JSON.stringify({ version: 1, pages: cleanLayouts(body.layouts) }, null, 2) + '\n');
          return send(res, 200, 'application/json', JSON.stringify({ saved: file }));
        }
        if (url.pathname === '/api/export') {
          const files = body.files && typeof body.files === 'object' ? Object.entries(body.files) : [];
          if (!files.length || files.some(([name, html]) => !EXPORT_FILES.has(name) || typeof html !== 'string' || !html.startsWith('<!doctype html>'))) return bad('Not an export of the four pages');
          const out = path.join(dir, 'preview');
          fs.mkdirSync(out, { recursive: true });
          for (const [name, html] of files) fs.writeFileSync(path.join(out, name), html);
          return send(res, 200, 'application/json', JSON.stringify({ saved: out }));
        }
      }
      return send(res, 404, 'text/plain', 'Not found');
    } catch (err) {
      return send(res, 500, 'application/json', JSON.stringify({ error: err.message }));
    }
  });
}

if (require.main === module) {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }
  createServer(opts).listen(opts.port, '127.0.0.1', function () {
    const port = this.address().port;
    console.log(`Design dashboard: http://127.0.0.1:${port}`);
    if (opts.project) console.log(`Project: ${opts.project}`);
    console.log(opts.library ? `Library: ${opts.library}` : 'Library: not set (pass --library or STUDIO_LIBRARY)');
    const sites = sitesFolder(opts);
    console.log(sites ? `Site themes: ${readSiteThemes(sites).length} from ${sites}` : 'Site themes: none (pass --sites or keep "Webdev Site Library" next to the library)');
  });
}

module.exports = { parseArgs, bundle, state, createServer, readSiteThemes };
