<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { loadEntry } from '../data/mufradat'
import { rootKey } from '../data/mufradat/roots'
import { countsLabel, markOpened, readProgress, wordId } from '../lib/mufradat-progress'
import { qsMetas } from '../data/qs-breakdown'
import ErrorPage from '../components/ErrorPage.vue'
import type { MufradatBook, MufradatEntry, MufradatExample, WordType } from '../types'

const props = defineProps<{ root: string }>()

const BOOK_LABEL: Record<MufradatBook, string> = {
  maqayis: 'Ibn Faris · Maqayis al-Lughah',
  mufradat: 'Ar-Raghib al-Isfahani · Al-Mufradat',
}

const router = useRouter()

const entry = ref<MufradatEntry | null>()

loadEntry(props.root).then(e => {
  entry.value = e
  if (e) markOpened(e.root)
})

const progress = readProgress()
const status = (d: { arabic: string }) => progress.status(wordId(entry.value!.root, d.arabic))
const learnedLabel = computed(() => {
  const e = entry.value
  if (!e) return ''
  return countsLabel(progress.counts(e.root, e.derivatives.map(d => d.arabic)))
})
const practice = () => router.push(`/mufradat/${rootKey(props.root)}/quiz`)

// Readers link here, so Back returns to the word that was tapped.
function back() {
  if (window.history.state?.back) router.back()
  else router.push('/mufradat')
}

function typeClass(type: WordType): string {
  return `qs-type-${type === "fi'l" ? 'fil' : type}`
}

function passageFor(ex: MufradatExample) {
  return qsMetas.find(m => m.surah === ex.surah && ex.ayah >= m.from && ex.ayah <= m.to)
}
</script>

<template>
  <div v-if="entry === undefined" class="fc-loading">Loading…</div>
  <ErrorPage v-else-if="entry === null" message="Root not found." back-to="/mufradat" />
  <div v-else class="qs-page">
    <div class="qs-header">
      <button class="btn-back" @click="back">← Back</button>
      <span class="qs-header-actions">
        <button class="btn-qs-play" @click="practice">Practice</button>
        <RouterLink class="mfr-all-link" to="/mufradat">All roots</RouterLink>
      </span>
    </div>

    <section class="mfr-asl">
      <span class="mfr-root">{{ entry.root }}</span>
      <span class="mfr-asl-label">Core meaning (asl)</span>
      <p class="mfr-asl-text">{{ entry.asl }}</p>
      <p class="mfr-explanation">{{ entry.explanation }}</p>
    </section>

    <section v-if="entry.quotes?.length" class="mfr-quotes">
      <figure v-for="q in entry.quotes" :key="q.book" class="mfr-quote">
        <figcaption class="mfr-quote-book">{{ BOOK_LABEL[q.book] }}</figcaption>
        <blockquote class="mfr-quote-arabic" dir="rtl" lang="ar">{{ q.arabic }}</blockquote>
        <p class="mfr-quote-translation">{{ q.translation }}</p>
      </figure>
    </section>

    <h3 class="mfr-section-title">
      Words from this root<span v-if="learnedLabel" class="mfr-learned"> · {{ learnedLabel }}</span>
    </h3>
    <ol class="mfr-tree">
      <li v-for="d in entry.derivatives" :key="d.arabic" class="mfr-branch">
        <div class="mfr-branch-head">
          <span class="mfr-word" lang="ar">{{ d.arabic }}</span>
          <span class="qs-detail-translit">{{ d.transliteration }}</span>
          <span class="qs-type-badge" :class="typeClass(d.type)">{{ d.type }}</span>
          <span v-if="d.pattern" class="mfr-pattern" lang="ar">{{ d.pattern }}</span>
          <span v-if="status(d) !== 'new'" class="mfr-status" :class="`mfr-status-${status(d)}`">
            {{ status(d) === 'learned' ? 'Learned' : 'Learning' }}
          </span>
        </div>
        <span class="qs-detail-meaning">{{ d.meaning }}</span>
        <p class="mfr-branch-text">{{ d.branch }}</p>
        <div v-if="d.example" class="mfr-example">
          <p class="mfr-example-arabic" dir="rtl" lang="ar">{{ d.example.arabic }}</p>
          <p class="mfr-example-translation">{{ d.example.translation }}</p>
          <span class="mfr-example-ref">
            QS {{ d.example.surah }}:{{ d.example.ayah }}
            <template v-if="passageFor(d.example)">
              · <RouterLink :to="`/qs/${passageFor(d.example)!.id}`">Open in Bedah Surah</RouterLink>
            </template>
          </span>
        </div>
      </li>
    </ol>

    <button class="btn-qs-play mfr-practice-end" @click="practice">Practice this root →</button>

    <p class="qs-audio-credit">
      Quotes from the OpenITI corpus · <RouterLink to="/credits">Sources</RouterLink>
    </p>
  </div>
</template>
