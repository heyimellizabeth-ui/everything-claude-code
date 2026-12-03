'use strict';

/**
 * Component library helpers: read and check the component notes that live in
 * the Obsidian vault folder "Webdev Component Library".
 *
 * Each component note starts with a front matter block. Only the flat
 * `key: value` and `key: [a, b]` forms used by the library are supported, so
 * no YAML dependency is needed.
 */

const fs = require('fs');
const path = require('path');

const REQUIRED = ['type', 'name', 'status', 'category', 'astryx', 'static', 'variants', 'states', 'tokens', 'rules', 'source', 'updated'];
const LIST_FIELDS = new Set(['astryx', 'variants', 'states', 'tokens', 'rules']);
const STATUSES = new Set(['approved', 'draft', 'retired']);
const CATEGORIES = new Set(['action', 'input', 'layout', 'navigation', 'overlay', 'data', 'feedback']);
const SOURCES = new Set(['studio-kit', 'radar', 'hermes', 'lizzy']);
const RULE_ID = /^[DTCLSMIPR][0-9]{1,2}$/;
const TOKEN = /^--[a-z0-9-]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function unquote(value) {
  const v = value.trim();
  if (v.length >= 2 && (v[0] === "'" || v[0] === '"') && v[v.length - 1] === v[0]) return v.slice(1, -1);
  return v;
}

function parseFrontMatter(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  if (lines[0] !== '---') return null;
  const end = lines.indexOf('---', 1);
  if (end === -1) return null;
  const data = {};
  for (const line of lines.slice(1, end)) {
    if (!line.trim()) continue;
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const raw = line.slice(idx + 1).trim();
    if (raw.startsWith('[') && raw.endsWith(']')) {
      const inner = raw.slice(1, -1).trim();
      data[key] = inner ? inner.split(',').map(unquote).filter(Boolean) : [];
    } else {
      data[key] = unquote(raw);
    }
  }
  return { data, body: lines.slice(end + 1).join('\n') };
}

function checkComponent(fileName, text) {
  const errors = [];
  const parsed = parseFrontMatter(text);
  if (!parsed) return [`${fileName}: no front matter block at the top`];
  const d = parsed.data;
  for (const key of REQUIRED) {
    if (d[key] === undefined || d[key] === '') errors.push(`${fileName}: missing "${key}"`);
  }
  for (const key of LIST_FIELDS) {
    if (d[key] !== undefined && !Array.isArray(d[key])) errors.push(`${fileName}: "${key}" must be a list like [a, b]`);
  }
  if (d.name && d.name !== path.basename(fileName, '.md')) errors.push(`${fileName}: name "${d.name}" does not match the file name`);
  if (d.status && !STATUSES.has(d.status)) errors.push(`${fileName}: status "${d.status}" is not one of ${[...STATUSES].join(', ')}`);
  if (d.category && !CATEGORIES.has(d.category)) errors.push(`${fileName}: category "${d.category}" is not one of ${[...CATEGORIES].join(', ')}`);
  if (d.source && !SOURCES.has(d.source)) errors.push(`${fileName}: source "${d.source}" is not one of ${[...SOURCES].join(', ')}`);
  if (d.updated && !DATE.test(d.updated)) errors.push(`${fileName}: updated "${d.updated}" is not a YYYY-MM-DD date`);
  for (const id of Array.isArray(d.rules) ? d.rules : []) {
    if (!RULE_ID.test(id)) errors.push(`${fileName}: rule "${id}" is not a rule code like S3`);
  }
  for (const t of Array.isArray(d.tokens) ? d.tokens : []) {
    if (!TOKEN.test(t)) errors.push(`${fileName}: token "${t}" is not a CSS custom property like --color-accent`);
  }
  if (!/^## Notes\s*$/m.test(parsed.body)) errors.push(`${fileName}: missing the "## Notes" section`);
  return errors;
}

function readLibrary(dir) {
  const components = [];
  const errors = [];
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort();
  for (const file of files) {
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    const parsed = parseFrontMatter(text);
    if (!parsed || parsed.data.type !== 'component') continue;
    errors.push(...checkComponent(file, text));
    components.push({ file, ...parsed.data });
  }
  return { components, errors };
}

module.exports = { parseFrontMatter, checkComponent, readLibrary, REQUIRED, CATEGORIES, STATUSES, SOURCES };
