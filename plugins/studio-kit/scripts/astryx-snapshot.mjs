#!/usr/bin/env node
/**
 * Renders Astryx components, as shown in the Astryx Storybook, to static HTML for
 * Design Studio's page blocks, and keeps only the Astryx CSS those blocks use.
 *
 * Usage:
 *   npm install --prefix <dir> @astryxdesign/core react react-dom @stylexjs/stylex
 *   node plugins/studio-kit/scripts/astryx-snapshot.mjs --packages <dir>
 *
 * Writes plugins/studio-kit/dashboard/astryx-snapshot.js. Each story below copies the
 * args of the Storybook story named in `storyId`; text that a page can edit is passed
 * as a %%field%% marker, which the dashboard fills in (see dashboard/astryx-blocks.js).
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '..', 'dashboard', 'astryx-snapshot.js');
const requireHere = createRequire(import.meta.url);
const { pruneCss, htmlClasses } = requireHere('./lib/css-prune.js');

function packagesDir(argv) {
  const i = argv.indexOf('--packages');
  return path.resolve(i >= 0 && argv[i + 1] ? argv[i + 1] : process.cwd());
}

const dir = packagesDir(process.argv.slice(2));
const req = createRequire(path.join(dir, 'package.json'));
const load = id => import(pathToFileURL(req.resolve(id)).href);

const { createElement: h, Fragment } = await load('react');
const { renderToStaticMarkup } = await load('react-dom/server');
const core = {};
for (const name of ['Button', 'Badge', 'Banner', 'Card', 'Heading', 'Text', 'TextInput', 'TextArea', 'CheckboxInput', 'Switch', 'ProgressBar', 'Blockquote', 'EmptyState', 'Token', 'VStack', 'HStack', 'Divider']) {
  core[name] = (await load(`@astryxdesign/core/${name}`))[name];
}
const version = JSON.parse(fs.readFileSync(path.join(path.dirname(req.resolve('@astryxdesign/core/astryx.css')), '..', 'package.json'), 'utf8')).version;
const css = fs.readFileSync(req.resolve('@astryxdesign/core/astryx.css'), 'utf8');

const f = name => `%%${name}%%`;
const noop = () => {};
const C = core;

// name: palette label; storybook: the Storybook title; fields: [key, label, kind]; defaults: starting text.
const COMPONENTS = [
  {
    name: 'Button', storybook: 'Core/Button',
    fields: [['label', 'Label', 'text'], ['to', 'Goes to', 'page']],
    defaults: { label: 'Get in touch', to: 'contact' },
    stories: [
      ['primary', 'Primary', 'core-button--primary', () => h(C.Button, { label: f('label'), variant: 'primary', href: f('to') })],
      ['secondary', 'Secondary', 'core-button--secondary', () => h(C.Button, { label: f('label'), variant: 'secondary', href: f('to') })],
      ['ghost', 'Ghost', 'core-button--ghost', () => h(C.Button, { label: f('label'), variant: 'ghost', href: f('to') })],
      ['large', 'Large primary', 'core-button--size-variants', () => h(C.Button, { label: f('label'), variant: 'primary', size: 'lg', href: f('to') })],
    ],
  },
  {
    name: 'Badge', storybook: 'Core/Badge',
    fields: [['label', 'Text', 'text']],
    defaults: { label: 'Available' },
    stories: [
      ['neutral', 'Neutral', 'core-badge--variants', () => h(C.Badge, { label: f('label'), variant: 'neutral' })],
      ['info', 'Info', 'core-badge--variants', () => h(C.Badge, { label: f('label'), variant: 'info' })],
      ['success', 'Success', 'core-badge--status-labels', () => h(C.Badge, { label: f('label'), variant: 'success' })],
      ['warning', 'Warning', 'core-badge--status-labels', () => h(C.Badge, { label: f('label'), variant: 'warning' })],
    ],
  },
  {
    name: 'Card', storybook: 'Core/Card',
    fields: [['title', 'Heading', 'text'], ['text', 'Text', 'textarea'], ['label', 'Button', 'text'], ['to', 'Button goes to', 'page']],
    defaults: { title: 'Brand and layout', text: 'A look that fits your business, set down in one design file.', label: 'Learn more', to: 'services' },
    stories: [
      ['simple', 'Heading and text', 'core-card--with-simple-content', () => h(C.Card, null,
        h(C.VStack, { gap: 2 }, h(C.Heading, { level: 3 }, f('title')), h(C.Text, { color: 'secondary' }, f('text'))))],
      ['action', 'With a button', 'core-card--with-inner-layout', () => h(C.Card, null,
        h(C.VStack, { gap: 3 }, h(C.Heading, { level: 3 }, f('title')), h(C.Text, { color: 'secondary' }, f('text')),
          h(C.HStack, { gap: 2 }, h(C.Button, { label: f('label'), variant: 'secondary', href: f('to') }))))],
      ['raised', 'Raised', 'core-card--elevations', () => h(C.Card, { elevation: 'med' },
        h(C.VStack, { gap: 2 }, h(C.Heading, { level: 3 }, f('title')), h(C.Text, { color: 'secondary' }, f('text'))))],
    ],
  },
  {
    name: 'Banner', storybook: 'Core/Banner',
    fields: [['title', 'Title', 'text'], ['description', 'Description', 'textarea']],
    defaults: { title: 'New projects open in January', description: 'Book a call now to reserve a start date.' },
    stories: [
      ['info', 'Info', 'core-banner--with-description', () => h(C.Banner, { status: 'info', title: f('title'), description: f('description') })],
      ['success', 'Success', 'core-banner--success', () => h(C.Banner, { status: 'success', title: f('title'), description: f('description') })],
      ['warning', 'Warning', 'core-banner--warning', () => h(C.Banner, { status: 'warning', title: f('title'), description: f('description') })],
      ['error', 'Error', 'core-banner--error', () => h(C.Banner, { status: 'error', title: f('title'), description: f('description') })],
    ],
  },
  {
    name: 'Text input', storybook: 'Core/TextInput',
    fields: [['label', 'Label', 'text'], ['placeholder', 'Placeholder', 'text'], ['description', 'Help text', 'text']],
    defaults: { label: 'Email', placeholder: 'name@studio.nl', description: 'We reply within two working days.' },
    stories: [
      ['default', 'Label only', 'core-textinput--default', () => h(C.TextInput, { label: f('label'), placeholder: f('placeholder'), value: '', onChange: noop })],
      ['description', 'With help text', 'core-textinput--with-description', () => h(C.TextInput, { label: f('label'), description: f('description'), placeholder: f('placeholder'), value: '', onChange: noop })],
    ],
  },
  {
    name: 'Text area', storybook: 'Core/TextArea',
    fields: [['label', 'Label', 'text'], ['placeholder', 'Placeholder', 'text']],
    defaults: { label: 'Message', placeholder: 'A few lines about your project' },
    stories: [
      ['default', 'Default', 'core-textarea--default', () => h(C.TextArea, { label: f('label'), placeholder: f('placeholder'), value: '', onChange: noop })],
    ],
  },
  {
    name: 'Checkbox', storybook: 'Core/CheckboxInput',
    fields: [['label', 'Label', 'text']],
    defaults: { label: 'Send me the monthly newsletter' },
    stories: [
      ['default', 'Unchecked', 'core-checkboxinput--default', () => h(C.CheckboxInput, { label: f('label'), value: false, onChange: noop })],
      ['checked', 'Checked', 'core-checkboxinput--checked', () => h(C.CheckboxInput, { label: f('label'), value: true, onChange: noop })],
    ],
  },
  {
    name: 'Switch', storybook: 'Core/Switch',
    fields: [['label', 'Label', 'text']],
    defaults: { label: 'Show prices with VAT' },
    stories: [
      ['off', 'Off', 'core-switch--default', () => h(C.Switch, { label: f('label'), value: false, onChange: noop })],
      ['on', 'On', 'core-switch--on', () => h(C.Switch, { label: f('label'), value: true, onChange: noop })],
    ],
  },
  {
    name: 'Progress bar', storybook: 'Core/ProgressBar',
    fields: [['label', 'Label', 'text']],
    defaults: { label: 'Project progress' },
    stories: [
      ['value', 'With value', 'core-progressbar--with-value-label', () => h(C.ProgressBar, { label: f('label'), value: 75, hasValueLabel: true })],
      ['plain', 'Bar only', 'core-progressbar--default', () => h(C.ProgressBar, { label: f('label'), value: 60 })],
    ],
  },
  {
    name: 'Quote', storybook: 'Core/Blockquote',
    fields: [['text', 'Quote', 'textarea'], ['cite', 'Who said it', 'text']],
    defaults: { text: 'They listened, then built exactly the site we had in mind.', cite: 'Studio owner, Amsterdam' },
    stories: [
      ['cite', 'With citation', 'core-blockquote--with-citation', () => h(C.Blockquote, { cite: f('cite') }, f('text'))],
      ['card', 'In a card', 'core-blockquote--default', () => h(C.Card, null, h(C.Blockquote, { cite: f('cite') }, f('text')))],
    ],
  },
  {
    name: 'Empty state', storybook: 'Core/EmptyState',
    fields: [['title', 'Title', 'text'], ['description', 'Description', 'textarea'], ['label', 'Button', 'text'], ['to', 'Button goes to', 'page']],
    defaults: { title: 'No openings right now', description: 'Leave your email and we will tell you when a spot opens.', label: 'Contact us', to: 'contact' },
    stories: [
      ['default', 'Text only', 'core-emptystate--default', () => h(C.EmptyState, { title: f('title'), description: f('description') })],
      ['actions', 'With a button', 'core-emptystate--with-actions', () => h(C.EmptyState, { title: f('title'), description: f('description'), actions: h(C.Button, { label: f('label'), variant: 'primary', href: f('to') }) })],
    ],
  },
  {
    name: 'Token', storybook: 'Core/Token',
    fields: [['label', 'Text', 'text']],
    defaults: { label: 'Web design' },
    stories: [
      ['default', 'Default', 'core-token--default', () => h(C.Token, { label: f('label') })],
    ],
  },
  {
    name: 'Divider', storybook: 'Core/Divider',
    fields: [],
    defaults: {},
    stories: [
      ['default', 'Line', 'core-divider--default', () => h(C.Divider, null)],
    ],
  },
];

const components = COMPONENTS.map(c => ({
  name: c.name,
  storybook: c.storybook,
  fields: c.fields,
  defaults: c.defaults,
  stories: c.stories.map(([id, name, storyId, make]) => ({
    id, name, storyId,
    html: renderToStaticMarkup(h(Fragment, null, make()), { identifierPrefix: 'AXID' }),
  })),
}));

for (const c of components) {
  for (const s of c.stories) {
    const markers = [...s.html.matchAll(/%%(\w+)%%/g)].map(m => m[1]);
    const unknown = markers.filter(m => !c.fields.some(([k]) => k === m));
    if (unknown.length) throw new Error(`${c.name} ${s.id}: unknown field ${unknown.join(', ')}`);
  }
}

const used = new Set();
for (const c of components) for (const s of c.stories) for (const cls of htmlClasses(s.html)) used.add(cls);
const pruned = pruneCss(css, used);

const banner = `'use strict';\n\n// Generated by scripts/astryx-snapshot.mjs from @astryxdesign/core ${version}. Do not edit by hand.\n// Run that script again to refresh the components or pick up a new Astryx release.\n\n`;
const data = { version, css: pruned, components };
fs.writeFileSync(OUT, `${banner}module.exports = ${JSON.stringify(data, null, 1)};\n`);
console.log(`Wrote ${path.relative(process.cwd(), OUT)}: ${components.length} components, ${components.reduce((n, c) => n + c.stories.length, 0)} stories, ${Math.round(pruned.length / 1024)} KB of CSS (from ${Math.round(css.length / 1024)} KB).`);
