#!/usr/bin/env node
'use strict';

/**
 * Checks the component notes in the vault's "Webdev Component Library" folder.
 *
 * Usage: node scripts/component-library-check.js <library folder> [--json]
 * Exit codes: 0 all notes pass, 1 a note fails, 2 usage error.
 */

const fs = require('fs');
const { readLibrary } = require('./lib/component-library');

function main(argv) {
  const json = argv.includes('--json');
  const dir = argv.find(a => !a.startsWith('--'));
  if (!dir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    console.error('Usage: component-library-check.js <library folder> [--json]');
    return 2;
  }
  const { components, errors } = readLibrary(dir);
  if (json) {
    console.log(JSON.stringify({ components: components.length, errors }, null, 2));
  } else {
    for (const e of errors) console.log(`FAIL ${e}`);
    console.log(`${components.length} components, ${errors.length} problems`);
  }
  return errors.length ? 1 : 0;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));

module.exports = { main };
