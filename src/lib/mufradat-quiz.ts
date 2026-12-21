import type { MufradatDerivative, MufradatEntry, QsWord } from '../types'
import { HARAKAT, rootKey } from '../data/mufradat/roots'
import { LEARNED_BOX, aslId, readProgress, wordId, type ProgressView } from './mufradat-progress'
import type { Question } from './quiz'
import { shuffle } from './random'

interface Item {
  entry: MufradatEntry
  d: MufradatDerivative
}

const itemsOf = (entries: MufradatEntry[]): Item[] => entries.flatMap(entry => entry.derivatives.map(d => ({ entry, d })))

const norm = (s: string) => s.trim().toLowerCase()

const rootPath = (entry: MufradatEntry) => `/mufradat/${rootKey(entry.root)}`

const tracking = ({ entry, d }: Item) => ({ trackId: wordId(entry.root, d.arabic), link: rootPath(entry) })

function asWord({ entry, d }: Item): QsWord {
  return { arabic: d.arabic, transliteration: d.transliteration, meaning: d.meaning, type: d.type, root: entry.root, notes: d.branch }
}

// Letters two roots share, repeats included (ر د د and د ر ك share د and ر).
function sharedLetters(a: string, b: string): number {
  const rest = [...rootKey(b)]
  let n = 0
  for (const ch of rootKey(a)) {
    const i = rest.indexOf(ch)
    if (i >= 0) {
      rest.splice(i, 1)
      n++
    }
  }
  return n
}

const contentWords = (s: string) => new Set(norm(s).split(/[^a-z']+/).filter(w => w.length >= 4))

// "menolak" and "menolak keras" would both be right, so an option sharing a
// content word with the answer is never used as a wrong option.
function overlaps(a: string, b: string): boolean {
  const wa = contentWords(a)
  return [...contentWords(b)].some(w => wa.has(w))
}

function nonNull<T>(x: T | null): x is T {
  return x !== null
}

// Plain alef also folds to ء here, so "ا ر ض" never sits beside "أ ر ض" as a
// second, near-identical right answer.
const optionKey = (root: string) => rootKey(root).replace(/ا/g, 'ء')

// The word's letters as written: ta marbuta counts as ت, alef maqsura as ي and
// alef madda as أ, the letters they stand for in a root. Some entries hold two
// words joined by "...", so anything but an Arabic letter is dropped.
function wordLetters(arabic: string): string[] {
  const s = arabic.replace(HARAKAT, '').replace(/ٱ/g, 'ا').replace(/ة/g, 'ت').replace(/ى/g, 'ي').replace(/آ/g, 'أ')
  return [...s].filter(ch => /[\u0621-\u064A]/.test(ch))
}

// A bare word like ثَوْب is just its root spelled out, so asking for its root tests nothing.
const hasAddedLetters = ({ entry, d }: Item) => wordLetters(d.arabic).length > entry.root.split(/\s+/).length

function subsequences(letters: string[], size: number): string[][] {
  if (size === 0) return [[]]
  const out: string[][] = []
  for (let i = 0; i <= letters.length - size; i++) {
    for (const rest of subsequences(letters.slice(i + 1), size - 1)) out.push([letters[i], ...rest])
  }
  return out
}

// Wrong roots are mostly built from the word's own letters, so spotting which
// options appear in the word gives nothing away: the learner has to know which
// letters are added (prefixes, suffixes, long vowels) and which radicals are
// hidden (قال is ق و ل). A و/ي swap and real roots sharing two letters fill in
// for words too short to offer enough.
function rootQuestion(item: Item, entries: MufradatEntry[]): Question | null {
  const correct = item.entry.root
  const letters = correct.split(/\s+/)
  const seen = new Set([optionKey(correct)])
  const distractors: string[] = []
  const add = (root: string) => {
    const key = optionKey(root)
    if (distractors.length < 3 && !seen.has(key)) {
      seen.add(key)
      distractors.push(root)
    }
  }
  const byCloseness = (roots: string[]) =>
    shuffle(roots)
      .map(root => ({ root, shared: sharedLetters(correct, root) }))
      .filter(r => r.shared < letters.length)
      .sort((a, b) => b.shared - a.shared)
      .map(r => r.root)

  byCloseness(subsequences(wordLetters(item.d.arabic), letters.length).map(s => s.join(' '))).forEach(add)
  const swapped = letters.map(l => (l === 'و' ? 'ي' : l === 'ي' ? 'و' : l)).join(' ')
  if (swapped !== correct) add(swapped)
  byCloseness(entries.map(e => e.root)).forEach(add)
  if (distractors.length < 3) return null

  return {
    prompt: item.d.arabic,
    promptLabel: 'Which root does this word come from?',
    correct,
    options: shuffle([correct, ...distractors]),
    arabicOptions: true,
    word: asWord(item),
    ...tracking(item),
  }
}

// One wrong option may be a sibling from the same root, so the learner has to
// tell related words apart; the rest are other roots' words of the same type.
function meaningQuestion(item: Item, all: Item[]): Question | null {
  const correct = item.d.meaning
  const taken = new Set([norm(correct)])
  const usable = (o: Item) => !taken.has(norm(o.d.meaning)) && !overlaps(o.d.meaning, correct)
  const distractors: string[] = []
  const take = (o: Item) => {
    taken.add(norm(o.d.meaning))
    distractors.push(o.d.meaning)
  }

  const sibling = shuffle(all.filter(o => o.entry === item.entry && o !== item)).find(usable)
  if (sibling) take(sibling)
  for (const o of shuffle(all.filter(o => o.entry !== item.entry && o.d.type === item.d.type))) {
    if (distractors.length === 3) break
    if (usable(o)) take(o)
  }
  if (distractors.length < 3) return null

  const ex = item.d.example
  return {
    prompt: item.d.arabic,
    promptLabel: 'What does this word mean?',
    correct,
    options: shuffle([correct, ...distractors]),
    ayatArabic: ex?.arabic,
    ayatRef: ex && `QS ${ex.surah}:${ex.ayah}`,
    ayatTranslation: ex?.translation,
    word: asWord(item),
    ...tracking(item),
  }
}

function aslQuestion(entry: MufradatEntry, entries: MufradatEntry[]): Question | null {
  const taken = new Set([norm(entry.asl)])
  const distractors = shuffle(entries)
    .filter(e => !taken.has(norm(e.asl)) && !overlaps(e.asl, entry.asl) && taken.add(norm(e.asl)))
    .slice(0, 3)
    .map(e => e.asl)
  if (distractors.length < 3) return null
  return {
    prompt: entry.root,
    promptLabel: 'What is the core meaning (asl) of this root?',
    correct: entry.asl,
    options: shuffle([entry.asl, ...distractors]),
    note: entry.explanation,
    trackId: aslId(entry.root),
    link: rootPath(entry),
  }
}

// Every word here shares the root, so "which root?" would always have the same
// answer: practice asks the asl, then the meaning of each word.
export function buildRootQuiz(entry: MufradatEntry, entries: MufradatEntry[], size = 12): Question[] {
  const all = itemsOf(entries)
  const own = all.filter(i => i.entry === entry)
  const meanings = shuffle(own.map(i => meaningQuestion(i, all)).filter(nonNull))
  return [aslQuestion(entry, entries), ...meanings].filter(nonNull).slice(0, size)
}

interface Target {
  entry: MufradatEntry
  item?: Item              // none: the root's asl
  id: string
}

const Tier = { Missed: 0, Learning: 1, NewOpened: 2, Learned: 3, NewUnopened: 4 } as const
type Tier = (typeof Tier)[keyof typeof Tier]

// New words from roots never opened come last: a question on a root never read is a guess.
function tierOf(box: number, opened: boolean): Tier {
  if (box === 1) return Tier.Missed
  if (box > 1 && box < LEARNED_BOX) return Tier.Learning
  if (box >= LEARNED_BOX) return Tier.Learned
  return opened ? Tier.NewOpened : Tier.NewUnopened
}

// After an answer the card shows the word's root, so a "which root?" question
// must be the only question on its root. Meaning and asl questions give each
// other nothing away, so a root can carry a few of them: someone who has
// opened only three roots still gets a review mostly about those.
const MAX_PER_ROOT = 3

// The weakest items first: missed, then being learned (longest unseen first),
// then new words from opened roots. A couple of learned items come back each
// time, and a couple of new words from unopened roots introduce new
// vocabulary; either fills in when there is too little else, learned first.
export function buildReviewQuiz(
  entries: MufradatEntry[],
  progress: ProgressView = readProgress(),
  size = 10,
  learnedSlots = 2,
  unopenedSlots = 2,
): Question[] {
  const all = itemsOf(entries)
  const targets: Target[] = [
    ...entries.map(entry => ({ entry, id: aslId(entry.root) })),
    ...all.map(item => ({ entry: item.entry, item, id: wordId(item.entry.root, item.d.arabic) })),
  ]
  const tier = (t: Target) => tierOf(progress.box(t.id), progress.opened(t.entry.root))
  const isNew = (t: Target) => tier(t) === Tier.NewOpened || tier(t) === Tier.NewUnopened
  const ranked = shuffle(targets).sort((a, b) =>
    tier(a) - tier(b) || (isNew(a) ? 0 : progress.seen(a.id) - progress.seen(b.id)))

  const picks: { t: Target; askRoot: boolean }[] = []
  const perRoot = new Map<MufradatEntry, number>()
  let words = 0
  const take = (list: Target[], upTo: number) => {
    for (const t of list) {
      if (picks.length >= upTo) return
      const n = perRoot.get(t.entry) ?? 0
      if (n >= MAX_PER_ROOT || picks.some(p => p.t === t)) continue
      const askRoot = !!t.item && n === 0 && hasAddedLetters(t.item) && words % 2 === 0
      if (t.item) words++
      perRoot.set(t.entry, askRoot ? MAX_PER_ROOT : n + 1)
      picks.push({ t, askRoot })
    }
  }
  const learned = ranked.filter(t => tier(t) === Tier.Learned)
  const unopened = ranked.filter(t => tier(t) === Tier.NewUnopened)
  const unopenedReserve = Math.min(unopenedSlots, unopened.length)
  take(ranked.filter(t => tier(t) <= Tier.NewOpened), size - Math.min(learnedSlots, learned.length) - unopenedReserve)
  take(learned, size - unopenedReserve)
  take(unopened, size)
  take(ranked, size)

  const questions = picks.map(({ t: { entry, item }, askRoot }) => {
    if (!item) return aslQuestion(entry, entries)
    return (askRoot && rootQuestion(item, entries)) || meaningQuestion(item, all)
  })
  return shuffle(questions.filter(nonNull))
}
