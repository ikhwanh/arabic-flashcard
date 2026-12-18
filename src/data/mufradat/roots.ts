// Kept apart from index.ts so the readers can check for an entry without
// bundling the whole manifest.
import rootsData from './mufradat-roots.json'

export const HARAKAT = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g

// Roots are written inconsistently across data sets ("أ ر ض" and "ء ر ض",
// "ش ي ء" and "ش ي أ"), so every hamza form collapses to ء for lookups.
export function rootKey(root: string): string {
  return root.replace(HARAKAT, '').replace(/[\s()]/g, '').replace(/[أإآؤئ]/g, 'ء').replace(/ى/g, 'ي')
}

const keys = new Set((rootsData as string[]).map(rootKey))

export function mufradatPath(root: string): string | undefined {
  const key = rootKey(root)
  return keys.has(key) ? `/mufradat/${key}` : undefined
}
