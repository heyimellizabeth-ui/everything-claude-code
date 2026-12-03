/**
 * Tests for plugins/studio-kit/dashboard (server.js, site.js and the engine copy)
 *
 * Run with: node tests/lib/studio-dashboard.test.js
 */

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const DASH = path.resolve(__dirname, '../../plugins/studio-kit/dashboard');
const LAB = path.resolve(__dirname, '../../prototypes/design-studio-lab/engine');
const { jsEngine } = require(path.join(DASH, 'engine/color'));
const studio = require(path.join(DASH, 'engine/studio'));
const site = require(path.join(DASH, 'site'));
const server = require(path.join(DASH, 'server'));

const BASE = Object.assign({}, studio.DEFAULT_STATE, { accent: site.HOUSE_ACCENT, project: 'Test studio' });

function request(port, method, urlPath, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: urlPath, headers }, res => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function runTests() {
  console.log('\n=== Testing studio dashboard ===\n');
  let passed = 0;
  let failed = 0;
  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✓ ${name}`);
      passed++;
    } catch (err) {
      console.log(`  ✗ ${name}`);
      console.log(`    Error: ${err.message}`);
      failed++;
    }
  }

  await test('engine copy matches the Lab engine', () => {
    for (const f of ['color.js', 'data.js', 'studio.js']) {
      assert.strictEqual(fs.readFileSync(path.join(DASH, 'engine', f), 'utf8'), fs.readFileSync(path.join(LAB, f), 'utf8'), `${f} differs`);
    }
  });

  await test('every page has full navigation, one h1 and marks the current page', () => {
    for (const p of site.PAGES) {
      const html = site.sampleSite(jsEngine, BASE, p.id);
      assert.strictEqual((html.match(/<h1/g) || []).length, 1, `${p.id} h1 count`);
      for (const other of site.PAGES) assert.ok(html.includes(`data-page="${other.id}"`), `${p.id} links to ${other.id}`);
      assert.ok(html.includes(`data-page="${p.id}" aria-current="page"`), `${p.id} marks itself`);
      assert.ok(!/Trusted by|average rating/i.test(html), 'no invented social proof (D14)');
      assert.ok(!/user-scalable=no|maximum-scale/.test(html), 'zoom stays on (S14)');
    }
  });

  await test('unknown page falls back to home', () => {
    assert.ok(site.sampleSite(jsEngine, BASE, 'nope').includes('<title>Home |'));
  });

  await test('house purple passes the slop check under C10', () => {
    const slop = site.gateChecks(jsEngine, BASE).find(c => c.id === 'slop');
    assert.strictEqual(slop.state, 'ok');
    assert.ok(slop.detail.includes('C10'));
    const other = site.gateChecks(jsEngine, Object.assign({}, BASE, { accent: '#5b3df5' })).find(c => c.id === 'slop');
    assert.strictEqual(other.state, 'warn');
  });

  await test('a low-contrast accent is marked on the page', () => {
    const S = Object.assign({}, BASE, { accent: '#f5e663' });
    const html = site.sampleSite(jsEngine, S, 'home', { showGate: true });
    assert.ok(html.includes('data-gate="Accent as link colour'), 'link flagged');
    assert.ok(html.includes('class="show-gate"'));
    assert.ok(!site.sampleSite(jsEngine, BASE, 'home').includes('data-gate='), 'clean accent has no flags');
  });

  await test('project names are escaped', () => {
    const html = site.sampleSite(jsEngine, Object.assign({}, BASE, { project: '<script>x</script>' }), 'about');
    assert.ok(!html.includes('<script>x</script>'));
    assert.ok(html.includes('&lt;script&gt;'));
  });

  await test('every starter component has a live preview', () => {
    const names = ['Button', 'Input', 'Form', 'Card', 'Navigation', 'Header', 'Footer', 'Hero', 'Modal', 'Table', 'Badge', 'Tabs'];
    for (const n of names) {
      const html = site.componentPreview(jsEngine, BASE, n);
      assert.ok(!html.includes('No live preview'), `${n} has a preview`);
    }
  });

  await test('draft components render their documented controls and inherit the selected theme', () => {
    const previews = {
      Accordion: /<details[^>]*>\s*<summary>/,
      Carousel: /aria-label="Previous slide"[\s\S]*aria-label="Next slide"/,
      'Cookie banner': /<button[^>]*>Accept<\/button>[\s\S]*<button[^>]*>Decline<\/button>/,
      'Theme toggle': /<select id="preview-theme">[\s\S]*<option value="dim">Dim<\/option>/,
    };
    for (const [name, markup] of Object.entries(previews)) {
      const html = site.componentPreview(jsEngine, { ...BASE, mode: 'dim' }, name);
      assert.match(html, markup, `${name} shows the preview controls`);
      assert.match(html, /html\{color-scheme:dark\}/, `${name} uses the current theme`);
      for (const [, script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
        assert.doesNotThrow(() => new Function(script), `${name} preview script parses`);
      }
    }
    assert.match(site.componentPreview(jsEngine, BASE, 'Unknown component'), /No live preview/);
    assert.match(site.componentPreview(jsEngine, BASE, 'constructor'), /No live preview/);
  });

  await test('each library component can be inserted, saved and exported as a page block', () => {
    const names = [
      'Accordion', 'Badge', 'Button', 'Card', 'Carousel', 'Cookie banner', 'Footer', 'Form',
      'Header', 'Hero', 'Input', 'Modal', 'Navigation', 'Table', 'Tabs', 'Theme toggle',
    ];
    const types = names.map(name => {
      const type = site.COMPONENT_TYPES.get(name);
      assert.ok(type, `${name} is available in Studio`);
      assert.strictEqual(site.BLOCKS[type].component, name);
      return type;
    });
    const layouts = site.cleanLayouts({ home: types.map(type => site.block(type)) });
    assert.deepStrictEqual(layouts.home.map(block => block.type), types);
    const malformed = site.cleanLayouts({ home: [{ type: 'carousel', props: { items: 'invalid' } }] });
    assert.deepStrictEqual(malformed.home, [site.block('carousel')]);
    const edit = site.sampleSite(jsEngine, BASE, 'home', { layouts, edit: true });
    assert.match(edit, /application\/x-studio-block/);
    const output = site.exportSite(jsEngine, BASE, layouts)['index.html'];
    for (const [i, type] of types.entries()) {
      assert.match(output, new RegExp(`data-component="${type}"`), `${names[i]} renders in the exported page`);
    }
    assert.strictEqual((output.match(/<header class="site-header"/g) || []).length, 1);
    assert.strictEqual((output.match(/<footer class="site-footer"/g) || []).length, 1);
    assert.doesNotMatch(output, /drop-line|contenteditable/);
    for (const [, script] of output.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      assert.doesNotThrow(() => new Function(script));
    }
  });

  await test('the page editor drops Studio components at the pointer position', () => {
    const html = site.sampleSite(jsEngine, BASE, 'home', { edit: true, still: true });
    const [, script] = /<script>([\s\S]*?)<\/script>/.exec(html);
    const handlers = {};
    const posts = [];
    const children = [0, 1, 2].map(index => ({
      dataset: { block: String(index) },
      matches: () => true,
      getBoundingClientRect: () => ({ top: index * 100, height: 100 }),
    }));
    const main = { children, querySelectorAll: () => children, insertBefore: () => {} };
    const document = {
      documentElement: { classList: { add: () => {} } },
      body: { hasAttribute: () => true },
      querySelector: () => main,
      querySelectorAll: () => [],
      addEventListener: (name, fn) => { handlers[name] = fn; },
      createElement: () => ({ remove: () => {} }),
    };
    const parent = { postMessage: ({ studio }) => posts.push(studio) };
    new Function('document', 'window', 'parent', script)(document, {}, parent);
    const drop = (clientY, type, value) => handlers.drop({
      clientY, preventDefault() {},
      dataTransfer: { types: [type], getData: () => value },
    });
    drop(0, 'text/plain', 'new:accordion');
    drop(130, site.BLOCK_DRAG_TYPE, 'new:accordion');
    drop(320, site.BLOCK_DRAG_TYPE, 'move:0');
    assert.deepStrictEqual(posts, [
      { act: 'insert', type: 'accordion', index: 1 },
      { act: 'move', from: 0, to: 3 },
    ]);
  });

  await test('motion dial changes the page (M10 levels, reduced motion kept)', () => {
    const at = m => site.sampleSite(jsEngine, Object.assign({}, BASE, { dials: [5, m, 5] }), 'home');
    assert.strictEqual(site.motionLevel(2), 0);
    assert.strictEqual(site.motionLevel(10), 3);
    assert.ok(!at(1).includes('.js .block:not(.in)'), 'static has no entrance');
    assert.ok(at(4).includes('translateY(0px)'), 'calm only fades');
    assert.ok(at(7).includes('translateY(16px)'), 'lively slides');
    assert.ok(at(10).includes('translateY(32px) scale(.98)'), 'cinematic sequence');
    assert.ok(at(7).includes('prefers-reduced-motion:reduce'), 'reduced motion handled');
    assert.ok(site.sampleSite(jsEngine, BASE, 'home', { still: true }).includes('data-still'));
  });

  await test('pages are built from blocks and edit mode adds the editor', () => {
    const layouts = site.defaultLayouts();
    layouts.home.push(site.block('image', { label: 'Shop front' }));
    const html = site.sampleSite(jsEngine, BASE, 'home', { layouts, edit: true, selected: 1 });
    assert.ok(html.includes('class="block selected" data-block="1"'));
    assert.ok(html.includes('data-edit="0.title" contenteditable="plaintext-only"'));
    assert.ok(html.includes('aria-label="Shop front"'));
    assert.ok(html.includes('class="editing"') || html.includes('editing'));
    const plain = site.sampleSite(jsEngine, BASE, 'home', { layouts });
    assert.ok(!plain.includes('contenteditable'), 'no editor outside edit mode');
    const empty = site.sampleSite(jsEngine, BASE, 'home', { layouts: { home: [] }, edit: true });
    assert.ok(empty.includes('Drag a block here'));
  });

  await test('preview keeps its scroll and sends undo keys in both modes', () => {
    for (const edit of [false, true]) {
      const html = site.sampleSite(jsEngine, BASE, 'home', { edit, scroll: 420, still: true });
      assert.ok(html.includes('var y=420;if(y)window.scrollTo(0,y)'), `scroll restored (edit ${edit})`);
      assert.ok(html.includes("act:'scroll'"), `scroll reported (edit ${edit})`);
      assert.ok(html.includes("'redo':'undo'"), `undo keys forwarded (edit ${edit})`);
    }
  });

  await test('inline text edits are tidied and Escape cancels them', () => {
    const html = site.sampleSite(jsEngine, BASE, 'home', { edit: true });
    assert.ok(html.includes("v.replace(/\\s+/g,' ').trim()"), 'spaces collapsed');
    assert.ok(html.includes("e.key==='Escape'"), 'Escape handled');
    assert.ok(html.includes('if(cancel||!v){cancel=false;t.textContent=orig;return;}'), 'cancel or empty restores the text');
    assert.ok(html.includes('.block-bar{position:absolute;bottom:-16px'), 'block toolbar stays off the text and the header');
  });

  await test('every block type renders with its defaults and variants', () => {
    for (const [type, def] of Object.entries(site.BLOCKS)) {
      for (const [variant] of def.variants) {
        const html = site.sampleSite(jsEngine, BASE, 'home', { layouts: { home: [site.block(type, { variant })] } });
        assert.ok(html.includes('data-block="0"'), `${type} ${variant}`);
      }
    }
  });

  await test('cleanLayouts drops unknown blocks, markup tricks and bad variants', () => {
    const out = site.cleanLayouts({ home: [{ type: 'evil', props: {} }, { type: 'hero', props: { title: '<img onerror=x>', variant: 'nope', onclick: 'x' } }], about: 'nope' });
    assert.strictEqual(out.home.length, 1);
    assert.strictEqual(out.home[0].props.variant, 'split');
    assert.ok(!('onclick' in out.home[0].props));
    const html = site.sampleSite(jsEngine, BASE, 'home', { layouts: out });
    assert.ok(!html.includes('<img onerror'));
    assert.deepStrictEqual(out.about, site.defaultLayouts().about);
  });

  await test('export makes four linked HTML files without the editor', () => {
    const files = site.exportSite(jsEngine, BASE, site.defaultLayouts());
    assert.deepStrictEqual(Object.keys(files).sort(), ['about.html', 'contact.html', 'index.html', 'services.html']);
    for (const html of Object.values(files)) {
      assert.ok(html.startsWith('<!doctype html>'));
      assert.ok(html.includes('href="about.html"'));
      assert.ok(!html.includes('contenteditable') && !html.includes('postMessage'));
    }
  });

  await test('Custom kind exists for projects outside the presets', () => {
    const { KINDS } = require(path.join(DASH, 'engine/data'));
    const custom = KINDS.find(k => k.id === 'custom');
    assert.ok(custom);
    const S = Object.assign({}, BASE, { kind: 'custom' });
    assert.ok(studio.output(jsEngine, Object.assign({}, S, { tab: 'master' })).includes('# Design System'));
  });

  await test('theme modes: light, dark, dim and high contrast', () => {
    assert.deepStrictEqual(studio.MODES.map(m => m[0]), ['light', 'dark', 'dim', 'contrast']);
    for (const preset of Object.keys(require(path.join(DASH, 'engine/data')).PRESETS)) {
      for (const [mode] of studio.MODES) {
        const t = studio.tokens(jsEngine, Object.assign({}, BASE, { preset, mode }));
        for (const k of ['bg', 'surface', 'text', 'muted', 'border']) assert.ok(/^#[0-9a-f]{6}$/i.test(t.pal[k]), `${preset}/${mode} ${k}`);
        assert.ok(jsEngine.contrast(t.pal.text, t.pal.bg) >= 4.5, `${preset}/${mode} body text contrast`);
      }
    }
    assert.strictEqual(studio.tokens(jsEngine, Object.assign({}, BASE, { mode: 'dim' })).dark, true);
    const hc = studio.tokens(jsEngine, Object.assign({}, BASE, { mode: 'contrast' }));
    assert.strictEqual(hc.pal.text, '#000000');
    assert.strictEqual(hc.pal.bg, '#ffffff');
    const css = studio.output(jsEngine, Object.assign({}, BASE, { mode: 'dim', tab: 'css' }));
    assert.ok(css.includes(':root[data-theme="dim"]'), 'dim CSS block');
    const html = site.sampleSite(jsEngine, Object.assign({}, BASE, { mode: 'dim' }), 'home');
    assert.ok(html.includes('color-scheme:dark'), 'dim preview is a dark colour scheme');
  });

  await test('a site theme replaces the palette; a bad one is ignored', () => {
    const theme = { name: 'Dark site', bg: '#171315', surface: '#221c1e', text: '#f2ebe8', muted: '#b3a7a4', border: '#3a3134' };
    const S = Object.assign({}, BASE, { mode: 'light', siteTheme: theme, accent: '#e58a74' });
    const t = studio.tokens(jsEngine, S);
    assert.strictEqual(t.pal.bg, '#171315');
    assert.strictEqual(t.dark, true);
    assert.strictEqual(t.theme, 'Dark site');
    assert.ok(site.sampleSite(jsEngine, S, 'home').includes('color-scheme:dark'));
    const css = studio.output(jsEngine, Object.assign({}, S, { tab: 'css' }));
    assert.ok(css.includes('--color-bg: #171315') && !css.includes('prefers-color-scheme'), 'site theme CSS is one theme');
    const master = studio.output(jsEngine, Object.assign({}, S, { tab: 'master' }));
    assert.ok(master.includes('| --color-bg | n/a | #171315 |'), 'site theme fills the dark column only');
    const bad = studio.tokens(jsEngine, Object.assign({}, BASE, { siteTheme: Object.assign({}, theme, { bg: 'red;}body{' }) }));
    assert.notStrictEqual(bad.pal.bg, 'red;}body{');
  });

  await test('parseArgs reads flags and rejects unknown ones', () => {
    const o = server.parseArgs(['--port', '5000', '--project', '.']);
    assert.strictEqual(o.port, 5000);
    assert.strictEqual(o.project, path.resolve('.'));
    assert.throws(() => server.parseArgs(['--nope']));
    assert.throws(() => server.parseArgs(['--port', 'abc']));
    assert.strictEqual(server.parseArgs(['--sites', '.']).sites, path.resolve('.'));
  });

  await test('browser bundle is valid JavaScript', () => {
    assert.doesNotThrow(() => new Function(server.bundle()));
  });

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-dashboard-'));
  const project = path.join(tmp, 'site');
  const library = path.join(tmp, 'library');
  fs.mkdirSync(project);
  fs.mkdirSync(library);
  fs.writeFileSync(path.join(library, 'Badge.md'), [
    '---', 'type: component', 'name: Badge', 'status: approved', 'category: feedback', 'astryx: [Badge]',
    "static: '<span>'", 'variants: [neutral]', 'states: [default]', 'tokens: [--color-accent]', 'rules: [C6]',
    'source: studio-kit', 'updated: 2026-12-03', '---', '', '# Badge', '',
    '## VS Code snippets', '', '```html studio-badge', '<span>Ready</span>', '```', '', '## Notes', '',
  ].join('\n'));
  const sitesDir = path.join(tmp, 'Webdev Site Library');
  fs.mkdirSync(sitesDir);
  const siteNote = (name, extra) => ['---', 'type: site', `name: "${name}"`, 'kind: own'].concat(extra, ['updated: 2026-12-03', '---', '', `# ${name}`, '', '## Notes', '']).join('\n');
  const good = ['theme-bg: "#ffffff"', 'theme-surface: "#f6f4f1"', 'theme-text: "#1c1c3f"', 'theme-muted: "#55566e"', 'theme-border: "#e3e1dd"', 'theme-accent: "#ec6605"'];
  fs.writeFileSync(path.join(sitesDir, 'Lift site.md'), siteNote('Lift site', good));
  fs.writeFileSync(path.join(sitesDir, 'Broken.md'), siteNote('Broken', good.map(l => l.replace('#ffffff', 'url(x)'))));
  fs.writeFileSync(path.join(sitesDir, 'No theme.md'), siteNote('No theme', []));
  fs.writeFileSync(path.join(sitesDir, 'Site library index.md'), '---\ntype: index\n---\n');
  fs.writeFileSync(path.join(sitesDir, 'List colour.md'), siteNote('List colour', good.map(line => line.replace('"#ffffff"', '["#ffffff"]'))));
  await test('site theme loader skips list colours and unavailable directories', () => {
    assert.deepStrictEqual(server.readSiteThemes(sitesDir).map(theme => theme.name), ['Lift site']);
    assert.deepStrictEqual(server.readSiteThemes(path.join(sitesDir, 'Lift site.md')), []);
  });
  const srv = server.createServer({ port: 0, project, library });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const host = `127.0.0.1:${port}`;
  try {
    await test('GET / and /app.js are served', async () => {
      const page = await request(port, 'GET', '/');
      assert.strictEqual(page.status, 200);
      assert.ok(page.body.includes('<title>Design Studio</title>'));
      const js = await request(port, 'GET', '/app.js');
      assert.strictEqual(js.status, 200);
    });

    await test('GET /api/state reports the project and the library', async () => {
      const res = await request(port, 'GET', '/api/state');
      const data = JSON.parse(res.body);
      assert.strictEqual(data.projectName, 'site');
      assert.strictEqual(data.hasMaster, false);
      assert.strictEqual(data.library.components.length, 1);
      assert.deepStrictEqual(data.library.errors, []);
      assert.deepStrictEqual(data.library.components[0].snippets, [
        { prefix: 'studio-badge', scope: 'html', code: '<span>Ready</span>' },
      ]);
      const snippet = data.library.vscodeSnippets['studio-badge'];
      assert.strictEqual(snippet.prefix, 'studio-badge');
      assert.strictEqual(snippet.scope, 'html');
      assert.deepStrictEqual(snippet.body, ['<span>Ready</span>']);
      assert.deepStrictEqual(data.siteThemes, [
        { name: 'Lift site', kind: 'own', bg: '#ffffff', surface: '#f6f4f1', text: '#1c1c3f', muted: '#55566e', border: '#e3e1dd', accent: '#ec6605' },
      ], 'only valid site notes next to the library become themes');
    });

    await test('POST /api/master writes design-system/MASTER.md', async () => {
      const text = studio.output(jsEngine, Object.assign({}, BASE, { tab: 'master' }));
      const res = await request(port, 'POST', '/api/master', JSON.stringify({ text }), { 'Content-Type': 'application/json', Origin: `http://${host}` });
      assert.strictEqual(res.status, 200, res.body);
      assert.strictEqual(fs.readFileSync(path.join(project, 'design-system', 'MASTER.md'), 'utf8'), text);
      assert.strictEqual(JSON.parse((await request(port, 'GET', '/api/state')).body).hasMaster, true);
    });

    await test('POST /api/pages and /api/export write into design-system/', async () => {
      const h = { 'Content-Type': 'application/json', Origin: `http://${host}` };
      const layouts = site.defaultLayouts();
      layouts.home.reverse();
      layouts.home.splice(1, 0, site.block('accordion'), site.block('button', { primary: 'Reserve a spot' }));
      const saved = await request(port, 'POST', '/api/pages', JSON.stringify({ layouts }), h);
      assert.strictEqual(saved.status, 200, saved.body);
      const file = JSON.parse(fs.readFileSync(path.join(project, 'design-system', 'pages.json'), 'utf8'));
      assert.strictEqual(file.pages.home[0].type, 'cta');
      assert.deepStrictEqual(file.pages.home.slice(1, 3).map(block => block.type), ['accordion', 'button']);
      assert.strictEqual(file.pages.home[2].props.primary, 'Reserve a spot');
      assert.strictEqual(JSON.parse((await request(port, 'GET', '/api/state')).body).pages.home[0].type, 'cta');
      const files = site.exportSite(jsEngine, BASE, layouts);
      const exp = await request(port, 'POST', '/api/export', JSON.stringify({ files }), h);
      assert.strictEqual(exp.status, 200, exp.body);
      assert.ok(fs.existsSync(path.join(project, 'design-system', 'preview', 'contact.html')));
      const exportedHome = fs.readFileSync(path.join(project, 'design-system', 'preview', 'index.html'), 'utf8');
      assert.match(exportedHome, /data-studio-accordion/);
      assert.match(exportedHome, /Reserve a spot/);
      const sneaky = await request(port, 'POST', '/api/export', JSON.stringify({ files: { '../../evil.html': '<!doctype html>' } }), h);
      assert.strictEqual(sneaky.status, 400);
    });

    await test('POST /api/master refuses other origins and other text', async () => {
      const cross = await request(port, 'POST', '/api/master', JSON.stringify({ text: '# Design System: x' }), { Origin: 'http://evil.example' });
      assert.strictEqual(cross.status, 403);
      const wrong = await request(port, 'POST', '/api/master', JSON.stringify({ text: 'rm -rf' }), { Origin: `http://${host}` });
      assert.strictEqual(wrong.status, 400);
    });

    await test('requests for another host name are refused', async () => {
      const res = await request(port, 'GET', '/api/state', null, { Host: 'attacker.example' });
      assert.strictEqual(res.status, 403);
    });

    await test('unknown paths return 404', async () => {
      assert.strictEqual((await request(port, 'GET', '/../../etc/passwd')).status, 404);
    });
  } finally {
    srv.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  await test('every Astryx block renders without leftover markers', async () => {
    const eng = jsEngine;
    const types = Object.keys(site.ASTRYX_BLOCKS);
    assert.ok(types.length >= 10, 'expected the Astryx components');
    for (const type of types) {
      for (const [variant] of site.BLOCKS[type].variants) {
        const html = site.sampleSite(eng, BASE, 'home', { layouts: { home: [site.block(type, { variant })] }, edit: true });
        assert.ok(!html.includes('%%'), `${type} ${variant} left a marker`);
        assert.ok(!html.includes('AXID'), `${type} ${variant} left an id prefix`);
        assert.ok(html.includes('class="astryx-block"'), `${type} ${variant} not wrapped`);
      }
    }
  });

  await test('Astryx blocks escape text, link to pages and get unique ids', async () => {
    const eng = jsEngine;
    const layouts = { home: [
      site.block('astryxButton', { label: '<img src=x onerror=alert(1)>', to: 'about' }),
      site.block('astryxTextinput', { placeholder: '"><script>x</script>' }),
      site.block('astryxTextinput'),
      site.block('astryxButton', { to: 'nowhere' }),
    ] };
    const html = site.sampleSite(eng, BASE, 'home', { layouts, edit: true });
    assert.ok(!html.includes('<img src=x'));
    assert.ok(!html.includes('<script>x</script>'));
    assert.ok(html.includes('href="#about" data-page="about"'));
    assert.ok(html.includes('href="#contact" data-page="contact"'), 'unknown page falls back to contact');
    assert.ok(html.includes('data-edit="0.label"'));
    const ids = [...html.matchAll(/ id="(_ax[^"]*)"/g)].map(m => m[1]);
    assert.strictEqual(new Set(ids).size, ids.length, 'ids repeat across blocks');
    const files = site.exportSite(eng, BASE, layouts);
    assert.ok(files['index.html'].includes('href="about.html"'));
    assert.ok(!files['index.html'].includes('data-edit'));
  });

  await test('Astryx CSS and theme tokens ship only with Astryx blocks', async () => {
    const eng = jsEngine;
    const marker = '--color-accent:var(--p-accent)';
    assert.ok(!site.sampleSite(eng, BASE, 'home').includes(marker));
    const html = site.sampleSite(eng, BASE, 'home', { layouts: { home: [site.block('astryxBanner')] } });
    assert.ok(html.includes(marker));
    assert.ok(html.includes('.astryx-banner') || html.includes('astryx-banner'));
    assert.ok(!html.includes('@layer astryx-base'), 'Astryx CSS should be unlayered so the theme mapping applies');
  });

  await test('cleanLayouts keeps Astryx blocks and resets unknown stories', async () => {
    const out = site.cleanLayouts({ home: [{ type: 'astryxBanner', props: { variant: 'bogus', title: 'Hi', extra: 'x' } }] });
    assert.strictEqual(out.home[0].type, 'astryxBanner');
    assert.strictEqual(out.home[0].props.variant, site.BLOCKS.astryxBanner.defaults.variant);
    assert.strictEqual(out.home[0].props.title, 'Hi');
    assert.ok(!Object.hasOwn(out.home[0].props, 'extra'));
  });

  await test('saving without --project is refused', async () => {
    const s2 = server.createServer({ port: 0, project: '', library: '' });
    await new Promise(r => s2.listen(0, '127.0.0.1', r));
    try {
      const res = await request(s2.address().port, 'POST', '/api/master', JSON.stringify({ text: '# Design System: x' }));
      assert.strictEqual(res.status, 400);
    } finally {
      s2.close();
    }
  });

  console.log('\n=== Test Results ===');
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total:  ${passed + failed}`);
  process.exit(failed > 0 ? 1 : 0);
}

runTests();
