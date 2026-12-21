import type { MufradatEntry, MufradatMeta } from '../../types'
import manifestData from './mufradat-manifest.json'
import { HARAKAT, rootKey } from './roots'

export const mufradatMetas: MufradatMeta[] = manifestData as MufradatMeta[]

// File "01" is alif (hamza included), "02" ba, … in hijaiyah order.
const LETTERS = [
  'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص',
  'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي',
]

export function letterOf(file: string): string {
  return LETTERS[Number(file) - 1]
}

// For search, a hamza and its seat, and alef wasla, all count as the plain letter.
export function foldArabic(s: string): string {
  return s.replace(HARAKAT, '').replace(/\s/g, '')
    .replace(/[أإآٱء]/g, 'ا').replace(/ؤ/g, 'و').replace(/[ئى]/g, 'ي').replace(/ة/g, 'ه')
}

const metaByKey = new Map(mufradatMetas.map(m => [rootKey(m.root), m]))

export function findMeta(root: string): MufradatMeta | undefined {
  return metaByKey.get(rootKey(root))
}

interface MufradatFile {
  entries: MufradatEntry[]
}

// Match letter files (e.g. "02.json"), not the manifest or root list
const loaders = import.meta.glob<MufradatFile>('./[0-9]*.json', { eager: false, import: 'default' })

export async function loadAllEntries(): Promise<MufradatEntry[]> {
  const files = await Promise.all(Object.values(loaders).map(load => load()))
  return files.flatMap(f => f.entries)
}

export async function loadEntry(root: string): Promise<MufradatEntry | null> {
  const meta = findMeta(root)
  const loader = meta && loaders[`./${meta.file}.json`]
  if (!loader) return null
  const key = rootKey(root)
  const raw = await loader()
  return raw.entries.find(e => rootKey(e.root) === key) ?? null
}
