/**
 * Tests for plugins/studio-kit/scripts/lib/css-prune.js
 *
 * Run with: node tests/lib/css-prune.test.js
 */

const assert = require('assert');
const path = require('path');

const { pruneCss, htmlClasses, selectors, classesIn } = require(path.resolve(__dirname, '../../plugins/studio-kit/scripts/lib/css-prune'));

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ✗ ${name}\n    ${err.message}`);
    failed++;
  }
}

console.log('\n=== Testing css-prune ===\n');

test('htmlClasses collects every class name', () => {
  const classes = htmlClasses('<div class="a b"><span class=" c  a"></span><p id="x"></p></div>');
  assert.deepStrictEqual([...classes].sort(), ['a', 'b', 'c']);
});

test('selectors splits only on top-level commas', () => {
  assert.deepStrictEqual(selectors('.a, .b:is(.c, .d), [data-x="1,2"]'), ['.a', '.b:is(.c, .d)', '[data-x="1,2"]']);
});

test('classesIn ignores attribute values and unescapes names', () => {
  assert.deepStrictEqual(classesIn('.a.b:not(#\\#)[data-x=".nope"]'), ['a', 'b']);
});

test('keeps used rules and :root, drops unused ones and layer wrappers', () => {
  const css = '@layer x, y;\n@layer x{:root, .t{--c:red}.a{color:red}.b{color:blue}.a.b{margin:0}}';
  const out = pruneCss(css, ['a']);
  assert.ok(out.includes(':root, .t{--c:red}'));
  assert.ok(out.includes('.a{color:red}'));
  assert.ok(!out.includes('.b{'));
  assert.ok(!out.includes('.a.b'));
  assert.ok(!out.includes('@layer'));
});

test('prunes inside @media and drops empty groups', () => {
  const out = pruneCss('@media (hover:hover){.a:hover{color:red}}@media print{.b{color:blue}}', new Set(['a']));
  assert.strictEqual(out, '@media (hover:hover){.a:hover{color:red}}');
});

test('keeps @keyframes and @property only when kept rules use them', () => {
  const css = '@property --x-used{syntax:"*";inherits:false}@property --x-gone{syntax:"*";inherits:false}@keyframes spin{to{rotate:1turn}}@keyframes fade{to{opacity:0}}.a{--x-used:1;animation:spin 1s}.b{animation:fade 1s;--x-gone:1}';
  const out = pruneCss(css, ['a']);
  assert.ok(out.includes('@property --x-used'));
  assert.ok(out.includes('@keyframes spin'));
  assert.ok(!out.includes('--x-gone'));
  assert.ok(!out.includes('@keyframes fade'));
});

test('ignores braces inside strings and comments', () => {
  const out = pruneCss('/* .b{} */.a::before{content:"}{"}.b{color:red}', ['a']);
  assert.strictEqual(out, '.a::before{content:"}{"}');
});

console.log('\n=== Test Results ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total:  ${passed + failed}`);
process.exit(failed > 0 ? 1 : 0);
