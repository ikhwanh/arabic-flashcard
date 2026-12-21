import { rootKey } from '../data/mufradat/roots'

// Leitner boxes without due dates: a right answer moves an item up one box,
// a wrong one sends it back to box 1, and the review asks the weakest first.
// Nothing ever falls "due", so skipping days builds no backlog. A first right
// answer lands in box 2, so box 1 always means "missed last time".
const KEY = 'mufradat_progress'
// Roots whose page was opened: the review takes new words mostly from these,
// since a question on a root never read is a guess.
const OPENED_KEY = 'mufradat_opened'
const MAX_BOX = 5
export const LEARNED_BOX = 4

interface ItemState {
  box: number
  seen: number      // when last answered, ms
  upDay?: string    // local date of the last promotion
}

type Store = Record<string, ItemState>

export type WordStatus = 'new' | 'learning' | 'learned'

function load(): Store {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Store
  } catch {
    return {}
  }
}

// Ids keep the harakat: within one root they are often all that tells words
// apart (أُذُن ear, أَذِنَ permitted, أَذَّنَ called out).
export function wordId(root: string, arabic: string): string {
  return `${rootKey(root)}|${arabic.normalize('NFC').replace(/\s+/g, ' ').trim()}`
}

export function aslId(root: string): string {
  return `${rootKey(root)}|asl`
}

function loadOpened(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(OPENED_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

export function markOpened(root: string) {
  const opened = loadOpened()
  if (opened.has(rootKey(root))) return
  opened.add(rootKey(root))
  localStorage.setItem(OPENED_KEY, JSON.stringify([...opened]))
}

const today = () => new Date().toLocaleDateString('en-CA')

// At most one promotion a day, or "Practice Again" five times in a row would
// mark a whole root learned in one sitting.
export function recordAnswer(id: string, correct: boolean) {
  const store = load()
  const prev = store[id]
  const now = Date.now()
  if (!correct) store[id] = { box: 1, seen: now }
  else if (prev?.upDay === today()) store[id] = { ...prev, seen: now }
  else store[id] = { box: Math.min(MAX_BOX, Math.max(prev?.box ?? 1, 1) + 1), seen: now, upDay: today() }
  localStorage.setItem(KEY, JSON.stringify(store))
}

export interface ProgressView {
  box: (id: string) => number
  seen: (id: string) => number
  status: (id: string) => WordStatus
  counts: (root: string, words: string[]) => WordCounts
  opened: (root: string) => boolean
}

export interface WordCounts {
  learned: number
  learning: number
}

// "2 learned · 4 learning"; words in progress count too, or a perfect first
// quiz would still show nothing, since learned takes right answers on 3 days.
export function countsLabel({ learned, learning }: WordCounts): string {
  return [learned && `${learned} learned`, learning && `${learning} learning`].filter(Boolean).join(' · ')
}

// One read of localStorage for a whole page render.
export function readProgress(): ProgressView {
  const store = load()
  const opened = loadOpened()
  const box = (id: string) => store[id]?.box ?? 0
  const status = (id: string): WordStatus => (box(id) >= LEARNED_BOX ? 'learned' : box(id) > 0 ? 'learning' : 'new')
  return {
    box,
    seen: id => store[id]?.seen ?? 0,
    status,
    counts: (root, words) => {
      const statuses = words.map(w => status(wordId(root, w)))
      return { learned: statuses.filter(s => s === 'learned').length, learning: statuses.filter(s => s === 'learning').length }
    },
    opened: root => opened.has(rootKey(root)),
  }
}

export function hasMufradatProgress(): boolean {
  return Object.keys(load()).length > 0 || loadOpened().size > 0
}

export function clearMufradatProgress() {
  localStorage.removeItem(KEY)
  localStorage.removeItem(OPENED_KEY)
}
