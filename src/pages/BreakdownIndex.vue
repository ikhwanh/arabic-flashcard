<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { qsMetas } from '../data/qs-breakdown'
import IndexCard from '../components/IndexCard.vue'
import { getBookmarks, getBookmarksOnly, setBookmarksOnly, toggleBookmark } from '../lib/bookmarks'
import { getLastOpened } from '../lib/last-opened'
import { getQsQuizScore, getQsScore } from '../lib/progress'

const router = useRouter()

const bookmarks = ref(getBookmarks())
const bookmarksOnly = ref(getBookmarksOnly())
const query = ref('')

const lastId = getLastOpened()
const lastMeta = qsMetas.find(m => m.id === lastId)

// Punctuation and spaces are dropped so "az zukhruf" and "11-14" match "Az-Zukhruf 11–14".
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')
const searchText = new Map(qsMetas.map(m => [
  m.id,
  [String(m.surah), m.surahName, m.title, m.description].map(normalize).join(' '),
]))

const terms = computed(() => query.value.split(/\s+/).map(normalize).filter(Boolean))

const shown = computed(() => qsMetas.filter(m =>
  (!bookmarksOnly.value || bookmarks.value.has(m.id))
  && terms.value.every(t => searchText.get(m.id)!.includes(t)),
))

function toggleBookmarksOnly() {
  bookmarksOnly.value = !bookmarksOnly.value
  setBookmarksOnly(bookmarksOnly.value)
}

function bookmarkLabel(id: string, heading: string) {
  return bookmarks.value.has(id) ? `Remove bookmark from ${heading}` : `Bookmark ${heading}`
}
</script>

<template>
  <div class="nav-page">
    <button v-if="lastMeta" class="qs-continue" @click="router.push(`/qs/${lastMeta.id}`)">
      <span class="qs-continue-label">Continue</span>
      <span class="qs-continue-title">{{ lastMeta.title }}</span>
      <span aria-hidden="true">→</span>
    </button>
    <div v-if="qsMetas.length > 0" class="qs-index-toolbar">
      <input
        v-model="query"
        class="qs-search"
        type="search"
        placeholder="Surah or topic"
        aria-label="Search surah or topic"
      />
      <button
        class="btn-qs-filter"
        :class="{ active: bookmarksOnly }"
        :aria-pressed="bookmarksOnly"
        @click="toggleBookmarksOnly"
      >
        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
          <path d="M4 2h8v12l-4-3-4 3z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
        </svg>
        Bookmarked only
      </button>
    </div>
    <div class="qs-index-grid">
      <p v-if="qsMetas.length === 0" class="nav-empty">No breakdowns yet. Generate one with the qs-breakdown command.</p>
      <p v-else-if="shown.length === 0 && terms.length > 0" class="nav-empty">No passages match “{{ query.trim() }}”.</p>
      <p v-else-if="shown.length === 0" class="nav-empty">No bookmarked passages yet. Tap the bookmark on a card to save it.</p>
      <IndexCard
        v-for="m in shown"
        :id="`qs-card-${m.id}`"
        :key="m.id"
        :class="{ 'qs-index-card-last': m.id === lastId }"
        :to="`/qs/${m.id}`"
        :heading="`QS ${m.surah} · ${m.surahName}`"
        :title="m.title"
        :desc="m.description"
        :count="`Ayat ${m.from}–${m.to} · ${m.verseCount} ayat`"
        :score="getQsScore(m.id)"
      >
        <div class="qs-card-actions">
          <button class="btn-qs-play-card" @click="router.push(`/qs/${m.id}/quiz`)">
            Quiz<template v-if="getQsQuizScore(m.id)"> · {{ getQsQuizScore(m.id) }}</template>
          </button>
          <button class="btn-qs-play-card" @click="router.push(`/qs/${m.id}/game`)">Play ▶</button>
          <button
            class="btn-qs-bookmark"
            :class="{ active: bookmarks.has(m.id) }"
            :aria-pressed="bookmarks.has(m.id)"
            :aria-label="bookmarkLabel(m.id, m.title)"
            :title="bookmarkLabel(m.id, m.title)"
            @click="bookmarks = toggleBookmark(m.id)"
          >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M4 2h8v12l-4-3-4 3z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
            </svg>
          </button>
        </div>
      </IndexCard>
    </div>
  </div>
</template>
