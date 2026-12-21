<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { loadAllEntries } from '../data/mufradat'
import { rootKey } from '../data/mufradat/roots'
import ErrorPage from '../components/ErrorPage.vue'
import QuizRunner from '../components/QuizRunner.vue'
import { buildReviewQuiz, buildRootQuiz } from '../lib/mufradat-quiz'
import { recordAnswer } from '../lib/mufradat-progress'
import { praise, type Question } from '../lib/quiz'
import type { MufradatEntry } from '../types'

const props = defineProps<{ root?: string }>()

const entries = shallowRef<MufradatEntry[]>()
const questions = ref<Question[]>([])
const run = ref(0)

const entry = computed(() => {
  if (!props.root || !entries.value) return undefined
  const key = rootKey(props.root)
  return entries.value.find(e => rootKey(e.root) === key) ?? null
})

const backTo = props.root ? `/mufradat/${rootKey(props.root)}` : '/mufradat'

function onAnswer(q: Question, correct: boolean) {
  if (q.trackId) recordAnswer(q.trackId, correct)
}

function start() {
  const all = entries.value!
  questions.value = entry.value ? buildRootQuiz(entry.value, all) : buildReviewQuiz(all)
  run.value++
}

loadAllEntries().then(es => {
  entries.value = es
  if (entry.value !== null) start()
})
</script>

<template>
  <div v-if="!entries" class="fc-loading">Loading…</div>
  <ErrorPage v-else-if="entry === null" message="Root not found." back-to="/mufradat" />
  <ErrorPage
    v-else-if="questions.length === 0"
    message="Not enough words to generate a quiz."
    :back-to="backTo"
  />
  <QuizRunner
    v-else
    :key="run"
    :title="entry ? `Practice · ${entry.root}` : 'Mufradat review'"
    :questions="questions"
    results-label="Show Results"
    :retry-label="entry ? 'Practice Again' : 'New Review'"
    :back-to="backTo"
    :praise="praise"
    @answer="onAnswer"
    @retry="start"
  />
</template>
