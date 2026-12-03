/**
 * Tests for plugins/studio-kit/scripts/lib/component-library.js and
 * component-library-check.js
 *
 * Run with: node tests/lib/component-library.test.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const lib = require('../../plugins/studio-kit/scripts/lib/component-library');

const CLI = path.resolve(__dirname, '../../plugins/studio-kit/scripts/component-library-check.js');

const GOOD = [
  '---',
  'type: component',
  'name: Button',
  'status: approved',
  'category: action',
  'astryx: [Button, IconButton]',
  "static: '<button>, or <a href>'",
  'variants: [primary, secondary]',
  'states: [default, hover, focus]',
  'tokens: [--color-accent, --radius-element]',
  'rules: [S3, S13]',
  'source: studio-kit',
  'updated: 2026-12-03',
  '---',
  '',
  '# Button',
  '',
  '## Notes',
  '',
].join('\n');

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    return true;
  } catch (err) {
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${err.message}`);
    return false;
  }
}

function tempLibrary(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'component-library-'));
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  return dir;
}

function noteWithSnippets(...lines) {
  return GOOD.replace('## Notes', ['## VS Code snippets', '', ...lines, '', '## Notes'].join('\n'));
}

function runTests() {
  console.log('\n=== Testing component-library.js ===\n');
  let passed = 0;
  let failed = 0;
  const run = (name, fn) => (test(name, fn) ? passed++ : failed++);

  run('parses scalars, quoted values and lists', () => {
    const { data } = lib.parseFrontMatter(GOOD);
    assert.strictEqual(data.name, 'Button');
    assert.strictEqual(data.static, '<button>, or <a href>');
    assert.deepStrictEqual(data.astryx, ['Button', 'IconButton']);
    assert.deepStrictEqual(data.tokens, ['--color-accent', '--radius-element']);
  });

  run('returns null without front matter', () => {
    assert.strictEqual(lib.parseFrontMatter('# Just a note'), null);
  });

  run('a correct note has no problems', () => {
    assert.deepStrictEqual(lib.checkComponent('Button.md', GOOD), []);
  });

  run('flags a missing field', () => {
    const errors = lib.checkComponent('Button.md', GOOD.replace('status: approved\n', ''));
    assert.ok(errors.some(e => e.includes('missing "status"')), errors.join('; '));
  });

  run('flags bad values', () => {
    const bad = GOOD
      .replace('category: action', 'category: widget')
      .replace('rules: [S3, S13]', 'rules: [S3, rule-13]')
      .replace('tokens: [--color-accent, --radius-element]', 'tokens: [accent]')
      .replace('updated: 2026-12-03', 'updated: yesterday');
    const errors = lib.checkComponent('Button.md', bad);
    for (const part of ['category "widget"', 'rule "rule-13"', 'token "accent"', 'updated "yesterday"']) {
      assert.ok(errors.some(e => e.includes(part)), `expected ${part} in ${errors.join('; ')}`);
    }
  });

  run('flags a name that differs from the file name', () => {
    const errors = lib.checkComponent('Card.md', GOOD);
    assert.ok(errors.some(e => e.includes('does not match')), errors.join('; '));
  });

  run('flags a missing Notes section', () => {
    const errors = lib.checkComponent('Button.md', GOOD.replace('## Notes', '## Other'));
    assert.ok(errors.some(e => e.includes('## Notes')), errors.join('; '));
  });

  run('readLibrary skips index and rules notes', () => {
    const dir = tempLibrary({
      'Button.md': GOOD,
      'Library index.md': '---\ntype: index\n---\n# Index\n',
      'Rules.md': '# Rules\n',
    });
    try {
      const { components, errors } = lib.readLibrary(dir);
      assert.strictEqual(components.length, 1);
      assert.deepStrictEqual(errors, []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  run('exports valid approved snippets from the designated section only', () => {
    const code = ['const path = "${base}/theme";', 'const directory = "A\\\\B";', '}'];
    const button = noteWithSnippets('```js studio-button', ...code, '```')
      .replace('# Button\n', '# Button\n\n```html studio-example\n<button>Example</button>\n```\n')
      + '\n```html studio-private\n<button>Private note</button>\n```\n';
    const draft = noteWithSnippets('```html studio-draft', '<button>Draft</button>', '```')
      .replace('status: approved', 'status: draft').replace('name: Button', 'name: Card');
    const retired = draft.replace('status: draft', 'status: retired').replace('name: Card', 'name: Badge');
    const invalid = draft.replace('status: draft', 'status: approved').replace('name: Card', 'name: Input')
      .replace('category: action', 'category: invalid');
    const dir = tempLibrary({ 'Button.md': button, 'Card.md': draft, 'Badge.md': retired, 'Input.md': invalid });
    try {
      const { components, errors } = lib.readLibrary(dir);
      assert.deepStrictEqual(components.find(component => component.name === 'Button').snippets, [
        { prefix: 'studio-button', scope: 'javascript', code: code.join('\n') },
      ]);
      assert.ok(errors.some(error => error.includes('Input.md')));
      const exported = lib.buildVSCodeSnippets(components);
      assert.deepStrictEqual(Object.keys(exported), ['studio-button']);
      assert.strictEqual(exported['studio-button'].scope, 'javascript');
      assert.strictEqual(exported['studio-button'].prefix, 'studio-button');
      assert.match(exported['studio-button'].description, /Button/);
      assert.deepStrictEqual(exported['studio-button'].body, [
        'const path = "\\${base\\}/theme";', 'const directory = "A\\\\\\\\B";', '\\}',
      ]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  run('reports a duplicate prefix and omits both conflicting snippets', () => {
    const button = noteWithSnippets('```html studio-conflict', '<button>First</button>', '```', '',
      '```tsx studio-only', '<Button>Unique</Button>', '```');
    const card = noteWithSnippets('```html studio-conflict', '<article>Second</article>', '```')
      .replace('name: Button', 'name: Card');
    const dir = tempLibrary({ 'Button.md': button, 'Card.md': card });
    try {
      const { components, errors } = lib.readLibrary(dir);
      assert.ok(errors.some(error => error.includes('studio-conflict')));
      const exported = lib.buildVSCodeSnippets(components);
      assert.deepStrictEqual(Object.keys(exported), ['studio-only']);
      assert.strictEqual(exported['studio-only'].scope, 'typescriptreact');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  run('CLI exits 0 on a clean library and 1 on a broken one', () => {
    const dir = tempLibrary({ 'Button.md': GOOD, 'Card.md': GOOD.replace('name: Button', 'name: Card').replace('source: studio-kit', 'source: somewhere') });
    try {
      const fail = spawnSync(process.execPath, [CLI, dir], { encoding: 'utf8' });
      assert.strictEqual(fail.status, 1, fail.stdout);
      assert.ok(fail.stdout.includes('source "somewhere"'));
      fs.writeFileSync(path.join(dir, 'Card.md'), GOOD.replace('name: Button', 'name: Card'));
      const ok = spawnSync(process.execPath, [CLI, dir, '--json'], { encoding: 'utf8' });
      assert.strictEqual(ok.status, 0, ok.stdout);
      assert.strictEqual(JSON.parse(ok.stdout).components, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  run('CLI exits 2 without a folder', () => {
    const res = spawnSync(process.execPath, [CLI], { encoding: 'utf8' });
    assert.strictEqual(res.status, 2);
  });

  console.log('\n=== Test Results ===');
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total:  ${passed + failed}`);
  process.exit(failed > 0 ? 1 : 0);
}

runTests();
