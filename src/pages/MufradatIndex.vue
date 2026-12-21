<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { foldArabic, letterOf, mufradatMetas } from '../data/mufradat'
import { rootKey } from '../data/mufradat/roots'
import { countsLabel, readProgress } from '../lib/mufradat-progress'
import type { MufradatMeta } from '../types'

const router = useRouter()
const query = ref('')
const progress = readProgress()
const totalWords = mufradatMetas.reduce((n, m) => n + m.words.length, 0)
const overallLabel = countsLabel(mufradatMetas.reduce((sum, m) => {
  const c = progress.counts(m.root, m.words)
  return { learned: sum.learned + c.learned, learning: sum.learning + c.learning }
}, { learned: 0, learning: 0 }))

function countLabel(m: MufradatMeta): string {
  const words = `${m.words.length} ${m.words.length === 1 ? 'word' : 'words'}`
  const label = countsLabel(progress.counts(m.root, m.words))
  return label ? `${words} · ${label}` : words
}

const searchText = new Map(mufradatMetas.map(m => [m.root, {
  arabic: [m.root, ...m.words].map(foldArabic),
  latin: `${m.asl} ${m.glosses}`.toLowerCase(),
}]))

const shown = computed(() => {
  const q = query.value.trim()
  if (!q) return mufradatMetas
  if (/[\u0600-\u06FF]/.test(q)) {
    const folded = foldArabic(q)
    return mufradatMetas.filter(m => searchText.get(m.root)!.arabic.some(w => w.includes(folded)))
  }
  const terms = q.toLowerCase().split(/\s+/)
  return mufradatMetas.filter(m => terms.every(t => searchText.get(m.root)!.latin.includes(t)))
})

const groups = computed(() => {
  const byFile = new Map<string, MufradatMeta[]>()
  for (const m of shown.value) byFile.set(m.file, [...(byFile.get(m.file) ?? []), m])
  return [...byFile].map(([file, metas]) => ({ file, letter: letterOf(file), metas }))
})

// Buttons, not #hash links: a hash change would remount the page through the router.
function jumpTo(file: string) {
  document.getElementById(`mfr-letter-${file}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<template>
  <div class="nav-page">
    <p class="mfr-intro">
      Quranic words grouped by root. Each root opens with its core meaning (asl), after Ibn Faris and
      Ar-Raghib, then shows how each word branches from it.
    </p>
    <p v-if="overallLabel" class="mfr-progress">{{ totalWords }} words · {{ overallLabel }}</p>
    <div v-if="mufradatMetas.length > 0" class="qs-index-toolbar">
      <input
        v-model="query"
        class="qs-search"
        type="search"
        placeholder="Root, word or meaning"
        aria-label="Search root, Arabic word or meaning"
      />
      <button class="btn-qs-play" @click="router.push('/mufradat/quiz')">
        Review quiz
      </button>
    </div>
    <nav v-if="!query.trim() && groups.length > 1" class="mfr-letters" aria-label="Jump to letter">
      <button v-for="g in groups" :key="g.file" class="mfr-letter-jump" @click="jumpTo(g.file)">{{ g.letter }}</button>
    </nav>

    <p v-if="mufradatMetas.length === 0" class="nav-empty">No roots yet. Generate them with the mufradat command.</p>
    <p v-else-if="shown.length === 0" class="nav-empty">No roots match “{{ query.trim() }}”.</p>

    <section v-for="g in groups" :id="`mfr-letter-${g.file}`" :key="g.file" class="mfr-group">
      <h3 class="mfr-group-letter">{{ g.letter }}</h3>
      <div class="mfr-grid">
        <RouterLink v-for="m in g.metas" :key="m.root" class="mfr-card" :to="`/mufradat/${rootKey(m.root)}`">
          <span class="mfr-card-root">{{ m.root }}</span>
          <span class="mfr-card-asl">{{ m.asl }}</span>
          <span class="mfr-card-count">{{ countLabel(m) }}</span>
        </RouterLink>
      </div>
    </section>
  </div>
</template>
