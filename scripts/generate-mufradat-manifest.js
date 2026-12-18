#!/usr/bin/env node
import { readFileSync, readdirSync, writeFileSync } from 'fs';
import { join, dirname, basename } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dir = join(__dirname, '..', 'src', 'data', 'mufradat');

const LETTERS = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي';

// Same as rootKey in src/data/mufradat/roots.ts (this script can't import TS).
const rootKey = root => root
  .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
  .replace(/[\s()]/g, '').replace(/[أإآؤئ]/g, 'ء').replace(/ى/g, 'ي');

const fileFor = root => {
  const first = rootKey(root)[0];
  return String(LETTERS.indexOf(first === 'ء' ? 'ا' : first) + 1).padStart(2, '0');
};

const files = readdirSync(dir).filter(f => /^\d+\.json$/.test(f)).sort();

const metas = [];
const seen = new Set();
let errors = 0;
const fail = msg => { console.error(msg); errors++; };

for (const filename of files) {
  const file = basename(filename, '.json');
  const path = join(dir, filename);
  const data = JSON.parse(readFileSync(path, 'utf8'));

  data.entries.sort((a, b) => (rootKey(a.root) < rootKey(b.root) ? -1 : 1));
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n');

  for (const e of data.entries) {
    const key = rootKey(e.root);
    if (fileFor(e.root) !== file) fail(`${filename}: ${e.root} belongs in ${fileFor(e.root)}.json`);
    if (seen.has(key)) fail(`${filename}: duplicate root ${e.root}`);
    seen.add(key);
    if (!e.asl || !e.explanation || !e.derivatives?.length) fail(`${filename}: ${e.root} is missing asl, explanation or derivatives`);
    metas.push({
      root: e.root,
      file,
      asl: e.asl,
      words: e.derivatives.map(d => d.arabic),
      glosses: e.derivatives.map(d => d.meaning).join('; '),
    });
  }
}

writeFileSync(join(dir, 'mufradat-manifest.json'), JSON.stringify(metas, null, 2) + '\n');
writeFileSync(join(dir, 'mufradat-roots.json'), JSON.stringify(metas.map(m => m.root)) + '\n');
console.log(`Generated mufradat-manifest.json with ${metas.length} roots from ${files.length} files`);
if (errors) process.exitCode = 1;
