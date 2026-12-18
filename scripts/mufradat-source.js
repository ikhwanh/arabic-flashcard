#!/usr/bin/env node
// Prints Ibn Faris's (Maqayis al-Lughah) and Ar-Raghib's (Al-Mufradat) entries
// for each root given, from the OpenITI texts, so /mufradat can quote them
// verbatim. The texts are downloaded once into .cache/openiti/.
//   node scripts/mufradat-source.js "ض ر ب" "س م و"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const cacheDir = join(__dirname, '..', '.cache', 'openiti');

const BOOKS = {
  maqayis: {
    title: 'Ibn Faris, Maqayis al-Lughah',
    url: 'https://raw.githubusercontent.com/OpenITI/0400AH/master/data/0395IbnFarisQazwini/0395IbnFarisQazwini.MucjamMaqayis/0395IbnFarisQazwini.MucjamMaqayis.Shamela0021710-ara1',
  },
  mufradat: {
    title: 'Ar-Raghib al-Isfahani, Al-Mufradat',
    url: 'https://raw.githubusercontent.com/OpenITI/0525AH/master/data/0502RaghibIsbahani/0502RaghibIsbahani.Mufradat/0502RaghibIsbahani.Mufradat.Shamela0023636-ara1',
  },
};

const rootKey = root => root
  .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
  .replace(/[\s()[\]]/g, '').replace(/[أإآؤئ]/g, 'ء').replace(/ى/g, 'ي');

// Both books head a weak-final root by its verb (سما, أتى), not its letters,
// and a doubled root by its two letters (قر, جث).
function candidates(key) {
  const out = new Set([key]);
  const stem = key.slice(0, -1);
  if (/[وي]$/.test(key)) for (const end of ['ا', 'ي', 'و']) out.add(stem + end);
  if (key.length === 3 && key[1] === key[2]) out.add(stem);
  return out;
}

async function loadBook(name) {
  mkdirSync(cacheDir, { recursive: true });
  const path = join(cacheDir, `${name}.txt`);
  if (!existsSync(path)) {
    const res = await fetch(BOOKS[name].url);
    if (!res.ok) throw new Error(`Failed to download ${name}: HTTP ${res.status}`);
    writeFileSync(path, await res.text());
  }
  return readFileSync(path, 'utf8').split('\n');
}

const clean = line => line
  .replace(/^#\s?|^~~/, '')
  .replace(/PageV\d+P\d+|ms\d+/g, '')
  .trim();

// OpenITI's "### |" headings in Al-Mufradat are sometimes misplaced at a page
// break mid-entry, while the real headword also stands alone as "# ضرب".
// Both count as entry starts; the reader picks the right one.
function headword(line) {
  const m = line.match(/^### \|+ (.*)$/) ?? line.match(/^# ([\u0600-\u06FF]+)\s*$/);
  return m && !/^[\d\s-]*$/.test(m[1]) ? m[1].trim() : null;
}

function entriesFor(lines, wanted) {
  const found = [];
  for (let i = 0; i < lines.length; i++) {
    const head = headword(lines[i]);
    if (!head || !wanted.has(rootKey(head))) continue;
    const body = [];
    for (let j = i + 1; j < lines.length && !headword(lines[j]); j++) {
      const text = clean(lines[j]);
      if (text && !text.startsWith('#META') && !/^### \|+ [\d\s-]*$/.test(lines[j])) body.push(text);
    }
    found.push(`[line ${i + 1}: ${head}]\n${body.join('\n')}`);
  }
  return found;
}

const roots = process.argv.slice(2);
if (roots.length === 0) {
  console.error('Usage: node scripts/mufradat-source.js "<root>" ["<root>" …]');
  process.exit(1);
}

const books = Object.fromEntries(await Promise.all(Object.keys(BOOKS).map(async n => [n, await loadBook(n)])));

for (const root of roots) {
  const wanted = candidates(rootKey(root));
  console.log(`\n================ ${root}`);
  for (const [name, lines] of Object.entries(books)) {
    const found = entriesFor(lines, wanted);
    console.log(`\n--- ${name} (${BOOKS[name].title})`);
    console.log(found.length ? found.join('\n\n') : '(no entry under this heading; grep the cached text)');
  }
}
