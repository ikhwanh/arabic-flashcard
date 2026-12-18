#!/usr/bin/env node
// Checks that every derivative's example is a verbatim slice of its ayah, using
// the same Uthmani text the breakdowns use. Ayahs are cached in .cache/quran/.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dir = join(__dirname, '..', 'src', 'data', 'mufradat');
const cacheDir = join(__dirname, '..', '.cache', 'quran');

async function ayahText(surah, ayah) {
  mkdirSync(cacheDir, { recursive: true });
  const path = join(cacheDir, `${surah}_${ayah}.txt`);
  if (!existsSync(path)) {
    const res = await fetch(`https://api.alquran.cloud/v1/ayah/${surah}:${ayah}/quran-uthmani`);
    if (!res.ok) throw new Error(`Failed to fetch ${surah}:${ayah}: HTTP ${res.status}`);
    writeFileSync(path, (await res.json()).data.text);
  }
  return readFileSync(path, 'utf8');
}

// Typed Arabic often stacks the same marks in another order (fatha then
// shadda instead of shadda then fatha), which looks the same but is not a
// verbatim slice. NFD puts marks in canonical order, so this finds the slice.
function findSlice(text, fragment) {
  const want = fragment.normalize('NFD');
  for (let i = 0; i < text.length; i++) {
    for (let j = i + 1; j <= text.length; j++) {
      const got = text.slice(i, j).normalize('NFD');
      if (got === want) return text.slice(i, j);
      if (got.length > want.length + 4) break;
    }
  }
  return null;
}

const fix = process.argv.includes('--fix');
let checked = 0;
let fixed = 0;
let errors = 0;

for (const filename of readdirSync(dir).filter(f => /^\d+\.json$/.test(f)).sort()) {
  const path = join(dir, filename);
  const data = JSON.parse(readFileSync(path, 'utf8'));
  let changed = false;
  for (const e of data.entries) {
    for (const d of e.derivatives) {
      if (!d.example) continue;
      const { surah, ayah, arabic } = d.example;
      const text = await ayahText(surah, ayah);
      checked++;
      if (text.includes(arabic)) continue;
      const slice = findSlice(text, arabic);
      if (slice && fix) {
        d.example.arabic = slice;
        changed = true;
        fixed++;
        continue;
      }
      errors++;
      const hint = slice ? ' (only the order of the marks differs: run with --fix)' : '';
      console.error(`${filename} ${e.root} ${d.arabic}: example is not in QS ${surah}:${ayah}${hint}\n  example: ${arabic}\n  ayah:    ${text}`);
    }
  }
  if (changed) writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
}

console.log(`${checked} examples checked, ${fixed} fixed, ${errors} not found in their ayah`);
if (errors) process.exitCode = 1;
