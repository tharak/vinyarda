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

// Without a browser nobody runs the drawing code. So look for uses of things that some other file offers,
// which are neither brought in nor made here.
const offers = (s) => [...s.matchAll(/^export (?:async )?(?:const|let|function\*?|class) ([\w$]+)/gm)].map((m) => m[1]).concat([...s.matchAll(/^export \{([^}]+)\}/gm)].flatMap((m) => m[1].split(',').map((n) => n.trim().split(' as ').at(-1))));
const offered = new Set(files.flatMap((f) => offers(readFileSync(f, 'utf8'))));
for (const f of files) test(`${f.slice(root.length + 1)} brings in what it uses of the others`, () => {
  const s = readFileSync(f, 'utf8').replace(/(^|\s)\/\/ .*$/gm, ''), body = s.replace(/^import .*$/gm, '').replace(/`[^`]*`/g, (t) => (/\b(vec[234]|float|uniform) /.test(t) ? "''" : t)).replace(/'(?:[^'\\\n]|\\.)*'/g, "''"), known = new Set();
  for (const [, list] of s.matchAll(/import \{([^}]+)\} from/g)) for (const n of list.split(',')) known.add(n.trim().split(' as ').at(-1));
  for (const [, before, n] of [...body.matchAll(/(\.\.\.|.|^)\b([A-Za-z_$][\w$]*)\((?!\$\{)/gm), ...body.matchAll(/(\.\.\.)([A-Za-z_$][\w$]*)\b/g)]) {
    if (!offered.has(n) || known.has(n) || before === '.') continue;
    assert.match(body, new RegExp(`(const|let|class|function\\*?) ${n}\\b|[,({[] ?${n}( = |,|\\)|\\]| \\}| =>)|^ +(async |static )?${n}\\(.*\\) \\{`, 'm'), `${n}() comes from nowhere`);
  }
});

test('every element the main script reaches for is on the page', () => {
  const page = readFileSync(join(root, 'index.html'), 'utf8') + readFileSync(join(root, 'src/ui/panels.js'), 'utf8');
  for (const [, id] of readFileSync(join(root, 'src/main.js'), 'utf8').matchAll(/(?:\$|set)\('([\w-]+)'/g)) assert.ok(page.includes(`id="${id}"`) || page.includes(`field('${id}'`), id);
});
