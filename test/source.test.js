// The graphics never load in Node, so at least make sure that every file
// parses and every relative import points at something real.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = readdirSync(join(root, 'src'), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => join(root, 'src', f));

for (const f of files) test(`${f.slice(root.length + 1)} parses and its imports exist`, () => {
  execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  for (const [, path] of readFileSync(f, 'utf8').matchAll(/from '([^']+)'/g)) {
    const to = join(dirname(f), path);
    assert.ok(existsSync(to), `${path} is missing`);
  }
});

test('every element the main script reaches for is on the page', () => {
  const page = readFileSync(join(root, 'index.html'), 'utf8') + readFileSync(join(root, 'src/ui/panels.js'), 'utf8');
  for (const [, id] of readFileSync(join(root, 'src/main.js'), 'utf8').matchAll(/(?:\$|set)\('([\w-]+)'/g)) assert.ok(page.includes(`id="${id}"`) || page.includes(`field('${id}'`), id);
});
