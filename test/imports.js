// node test/imports.js : does every file import only things that the other file really exports?
// Quick, so run it after moving or renaming something.

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const ROOT = join(import.meta.dirname, '..');

const files = ['js', 'test', 'tools'].map((folder) => join(ROOT, folder)).flatMap(scriptsIn);

function scriptsIn(folder) {
  try {
    return readdirSync(folder, { recursive: true })
      .filter((name) => name.endsWith('.js'))
      .map((name) => join(folder, name));
  } catch {
    return []; // no such folder
  }
}

const withoutComments = (code) => code.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
const readCode = (file) => withoutComments(readFileSync(file, 'utf8'));

/** The names in "{ a, b as c }"; "side" 0 is the name before "as", 1 the one after it. */
const namesIn = (list, side) =>
  list
    .split(',')
    .map((part) => part.trim().split(/\s+as\s+/))
    .filter(([name]) => name)
    .map((names) => names[side] ?? names[0]);

const known = new Map();

function exportsOf(file) {
  if (!known.has(file)) {
    const code = readCode(file);
    const names = [
      ...code.matchAll(/^export (?:async )?(?:const|let|class|function\*?) (\w+)/gm),
    ].map((match) => match[1]);
    for (const [, list] of code.matchAll(/^export \{([^}]*)\}/gm)) {
      names.push(...namesIn(list, 1));
    }

    known.set(file, new Set(names));
  }

  return known.get(file);
}

let bad = 0;
const complain = (file, text) => {
  bad++;
  console.log(`FAIL ${relative(ROOT, file)}: ${text}`);
};

for (const file of files) {
  const code = readCode(file);
  const imports = /^import (?:\* as (\w+)|\{([^}]*)\}) from '(\.[^']+)'/gm;
  for (const [, whole, list, path] of code.matchAll(imports)) {
    const target = join(dirname(file), path);
    if (path.includes('/lib/')) {
      continue;
    }

    const exported = exportsOf(target);
    const used = list
      ? namesIn(list, 0)
      : [...code.matchAll(new RegExp(`(?<![\\w.$])${whole}\\.(\\w+)`, 'g'))].map((m) => m[1]);
    for (const name of new Set(used)) {
      if (!exported.has(name)) {
        complain(file, `${path} has no "${name}"`);
      }
    }
  }
}

console.log(bad ? `${bad} wrong` : `ok   the imports of ${files.length} files match`);
process.exit(bad ? 1 : 0);
