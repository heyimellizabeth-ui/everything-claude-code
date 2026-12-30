/**
 * Thin ECC / studio-kit wrappers that route to sibling tools
 * without vendoring their skill trees.
 *
 * Run with: node tests/skills/thin-wrappers.test.js
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.join(__dirname, '..', '..');

const WRAPPERS = [
  {
    name: 'graphify-codebase',
    skillPath: path.join(REPO_ROOT, 'skills', 'graphify-codebase', 'SKILL.md'),
    mustInclude: [
      'graphify',
      'unfamiliar',
      'When to Use',
      'When Not to Use',
    ],
  },
  {
    name: 'obsidian-vault',
    skillPath: path.join(REPO_ROOT, 'skills', 'obsidian-vault', 'SKILL.md'),
    mustInclude: [
      'vault',
      'obsidian-markdown',
      'When to Use',
      'When Not to Use',
    ],
  },
  {
    name: 'office-documents',
    skillPath: path.join(REPO_ROOT, 'skills', 'office-documents', 'SKILL.md'),
    mustInclude: [
      'docx',
      'pdf',
      'pptx',
      'xlsx',
      'frontend-design',
      'When to Use',
      'When Not to Use',
    ],
  },
  {
    name: 'rea-video-breakdown',
    skillPath: path.join(REPO_ROOT, 'skills', 'rea-video-breakdown', 'SKILL.md'),
    mustInclude: [
      'rea-video',
      'VIDEO.md',
      'When to Use',
      'When Not to Use',
    ],
  },
  {
    name: 'hallmark-render-gate',
    skillPath: path.join(REPO_ROOT, 'plugins', 'studio-kit', 'skills', 'hallmark-render-gate', 'SKILL.md'),
    mustInclude: [
      'Hallmark',
      'design-gate',
      'render',
      'When to Use',
      'When Not to Use',
    ],
  },
];

const FORBIDDEN_SHIPPED_TREES = [
  'skills/docx',
  'skills/pdf',
  'skills/pptx',
  'skills/xlsx',
  'skills/hallmark',
  'skills/graphify',
  'skills/obsidian-markdown',
  'skills/obsidian-bases',
  'skills/json-canvas',
  'skills/obsidian-cli',
  'skills/rea-video',
  'plugins/studio-kit/skills/docx',
  'plugins/studio-kit/skills/pdf',
  'plugins/studio-kit/skills/pptx',
  'plugins/studio-kit/skills/xlsx',
  'plugins/studio-kit/skills/hallmark',
  'plugins/studio-kit/skills/graphify',
  'plugins/studio-kit/skills/rea-video',
];

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    return true;
  } catch (error) {
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
    return false;
  }
}

function readSkill(filePath) {
  assert.ok(fs.existsSync(filePath), `missing ${path.relative(REPO_ROOT, filePath)}`);
  const content = fs.readFileSync(filePath, 'utf8');
  assert.ok(content.trim().length > 0, `${path.relative(REPO_ROOT, filePath)} is empty`);
  return content;
}

function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(match, 'SKILL.md is missing YAML frontmatter');
  return match[1];
}

function main() {
  console.log('\n=== Testing thin sibling-tool wrappers ===\n');

  let passed = 0;
  let failed = 0;

  for (const wrapper of WRAPPERS) {
    if (test(`${wrapper.name} ships as an ECC-native wrapper`, () => {
      const content = readSkill(wrapper.skillPath);
      const frontmatter = parseFrontmatter(content);
      assert.match(frontmatter, new RegExp(`^name:\\s*${wrapper.name}\\s*$`, 'm'));
      assert.match(frontmatter, /^description:\s+\S/m);
      assert.doesNotMatch(frontmatter, /^description:\s*[|>]/m);
      assert.match(frontmatter, /^origin:\s*ECC\s*$/m);
      for (const needle of wrapper.mustInclude) {
        assert.ok(
          content.includes(needle),
          `${wrapper.name} should mention ${JSON.stringify(needle)}`
        );
      }
      const skillDir = path.dirname(wrapper.skillPath);
      const extras = fs.readdirSync(skillDir).filter(name => name !== 'SKILL.md');
      assert.deepStrictEqual(
        extras,
        [],
        `${wrapper.name} should be a short SKILL.md wrapper, found extra files: ${extras.join(', ')}`
      );
    })) {
      passed += 1;
    } else {
      failed += 1;
    }
  }

  if (test('sibling skill trees are not copied into shipped skills/', () => {
    for (const relative of FORBIDDEN_SHIPPED_TREES) {
      const absolute = path.join(REPO_ROOT, relative);
      assert.ok(!fs.existsSync(absolute), `imported sibling tree must not ship at ${relative}`);
    }
  })) {
    passed += 1;
  } else {
    failed += 1;
  }

  if (test('wrapper skills are recorded in docs/capabilities.json', () => {
    const catalog = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'docs', 'capabilities.json'), 'utf8')
    );
    const recorded = new Set(
      (catalog.capabilities || [])
        .filter(entry => entry.kind === 'skill' && entry.repo === 'everything-claude-code')
        .map(entry => entry.name)
    );
    for (const wrapper of WRAPPERS) {
      assert.ok(
        recorded.has(wrapper.name),
        `${wrapper.name} must appear in docs/capabilities.json so capabilities:check and Design Studio can see it`
      );
    }
  })) {
    passed += 1;
  } else {
    failed += 1;
  }

  if (test('ECC wrappers are listed in install-modules.json', () => {
    const modules = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'manifests', 'install-modules.json'), 'utf8')
    ).modules;
    const claimed = new Set(modules.flatMap(module => module.paths || []));
    for (const wrapper of WRAPPERS.filter(item => item.skillPath.includes(`${path.sep}skills${path.sep}`) && !item.skillPath.includes('studio-kit'))) {
      const relative = `skills/${wrapper.name}`;
      assert.ok(claimed.has(relative), `${relative} must be in manifests/install-modules.json`);
    }
  })) {
    passed += 1;
  } else {
    failed += 1;
  }

  console.log(`\nPassed: ${passed}`);
  console.log(`Failed: ${failed}`);
  process.exit(failed > 0 ? 1 : 0);
}

main();
