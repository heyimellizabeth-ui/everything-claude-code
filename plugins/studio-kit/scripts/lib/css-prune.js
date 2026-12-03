'use strict';

/**
 * Keeps only the CSS rules a piece of HTML can use. Built for atomic CSS such as
 * Astryx's precompiled StyleX file, where every rule targets one or two classes.
 *
 * pruneCss(css, classes) returns the rules whose selector list has at least one
 * selector made only of classes in `classes` (selectors with no class, such as
 * `:root`, are kept). @media, @supports, @container and @layer blocks are pruned
 * inside and dropped when empty; @layer wrappers are removed so the result is
 * unlayered. @keyframes and @property are kept only when the kept rules name them.
 */

const GROUPS = /^@(media|supports|container|layer|scope)\b/i;

// Splits CSS into top-level statements: { prelude, body } for blocks, { text } for `@x ...;`.
function split(css) {
  const out = [];
  let depth = 0;
  let start = 0;
  let open = -1;
  let quote = '';
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") { quote = c; continue; }
    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      if (depth === 0) {
        const before = css.slice(start, i);
        if (before.trim()) out.push({ text: before.trim() });
        start = end < 0 ? css.length : end + 2;
      }
      i = end < 0 ? css.length : end + 1;
      continue;
    }
    if (c === '{') {
      if (depth === 0) open = i;
      depth++;
    } else if (c === '}') {
      depth--;
      if (depth === 0) {
        out.push({ prelude: css.slice(start, open).trim(), body: css.slice(open + 1, i) });
        start = i + 1;
      }
    } else if (c === ';' && depth === 0) {
      const text = css.slice(start, i + 1).trim();
      if (text) out.push({ text });
      start = i + 1;
    }
  }
  return out;
}

// Splits a selector list on commas that are not inside brackets or parentheses.
function selectors(prelude) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < prelude.length; i++) {
    const c = prelude[i];
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === ',' && depth === 0) { parts.push(prelude.slice(start, i)); start = i + 1; }
  }
  parts.push(prelude.slice(start));
  return parts.map(s => s.trim()).filter(Boolean);
}

function classesIn(selector) {
  // Drop attribute selectors and strings first, so `[data-x=".y"]` is not read as a class.
  const plain = selector.replace(/\[[^\]]*\]/g, '').replace(/"[^"]*"|'[^']*'/g, '');
  return [...plain.matchAll(/\.((?:\\.|[A-Za-z0-9_-])+)/g)].map(m => m[1].replace(/\\(.)/g, '$1'));
}

function keepRule(prelude, used) {
  return selectors(prelude).some(sel => classesIn(sel).every(c => used.has(c)));
}

function pruneBlock(css, used) {
  const kept = [];
  for (const item of split(css)) {
    if (item.text !== undefined) {
      // `@layer a, b;` order statements are not needed once the layers are removed.
      if (!/^@layer\b/i.test(item.text) && !/^\/\*/.test(item.text)) kept.push(item.text);
      continue;
    }
    const { prelude, body } = item;
    if (/^@layer\b/i.test(prelude)) {
      const inner = pruneBlock(body, used);
      if (inner) kept.push(inner);
    } else if (GROUPS.test(prelude)) {
      const inner = pruneBlock(body, used);
      if (inner) kept.push(`${prelude}{${inner}}`);
    } else if (/^@(keyframes|-webkit-keyframes|property)\b/i.test(prelude)) {
      kept.push({ at: prelude, text: `${prelude}{${body.trim()}}` });
    } else if (/^@/.test(prelude)) {
      kept.push(`${prelude}{${body.trim()}}`);
    } else if (keepRule(prelude, used)) {
      kept.push(`${prelude}{${body.trim()}}`);
    }
  }
  // Second pass: keep @keyframes and @property only when the kept rules mention them.
  const text = kept.filter(k => typeof k === 'string').join('\n');
  return kept.filter(k => {
    if (typeof k === 'string') return true;
    const name = k.at.replace(/^@\S+\s+/, '').trim();
    return name && text.includes(name);
  }).map(k => (typeof k === 'string' ? k : k.text)).join('\n');
}

function pruneCss(css, classes) {
  const used = classes instanceof Set ? classes : new Set(classes);
  return pruneBlock(String(css), used);
}

// Every class name used in an HTML string.
function htmlClasses(html) {
  const out = new Set();
  for (const m of String(html).matchAll(/\sclass="([^"]*)"/g)) {
    for (const c of m[1].split(/\s+/)) if (c) out.add(c);
  }
  return out;
}

module.exports = { pruneCss, htmlClasses, split, selectors, classesIn };
