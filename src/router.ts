import { createRouter, createWebHistory } from 'vue-router'
import { setLastOpened } from './lib/last-opened'

export type NavTab = 'breakdown' | 'mufradat' | 'reading' | 'dzikir' | 'prayer' | 'calendar'

declare module 'vue-router' {
  interface RouteMeta {
    tab?: NavTab
    header?: boolean
  }
}

// Before the switch to path routing every link was a hash (#deck/<id>), so
// rewrite old bookmarks to their path equivalent before the router
// reads the URL (this must run before createWebHistory).
if (/^#[a-z]/.test(window.location.hash)) {
  history.replaceState(null, '', import.meta.env.BASE_URL + window.location.hash.slice(1))
}

// Pages load their data after mounting, so a saved offset is restored only
// once the page has grown tall enough to scroll there (or after a second).
function whenScrollable(top: number): Promise<void> {
  const start = performance.now()
  return new Promise(resolve => {
    const check = () => {
      const room = document.documentElement.scrollHeight - window.innerHeight
      if (room >= top || performance.now() - start > 1000) resolve()
      else requestAnimationFrame(check)
    }
    check()
  })
}

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior(to, from, savedPosition) {
    // Returning from a passage centers its card, even on a history pop:
    // the search query is not restored, so a saved offset may point elsewhere.
    const card = to.path === '/qs' && from.path.startsWith('/qs/')
      ? document.getElementById(`qs-card-${String(from.params.id)}`)
      : null
    if (card) return { el: card, top: Math.max(0, (window.innerHeight - card.offsetHeight) / 2) }
    if (savedPosition) return whenScrollable(savedPosition.top).then(() => savedPosition)
    return { top: 0 }
  },
  routes: [
    { path: '/', redirect: '/qs' },
    { path: '/qs', component: () => import('./pages/BreakdownIndex.vue'), meta: { tab: 'breakdown', header: true } },
    { path: '/qs/:id', component: () => import('./pages/QsBreakdownPage.vue'), props: true },
    { path: '/qs/:id/quiz', component: () => import('./pages/QsQuizPage.vue'), props: true },
    {
      path: '/qs/:id/game/:ayah?',
      component: () => import('./pages/QsGamePage.vue'),
      props: route => ({
        id: route.params.id,
        ayah: route.params.ayah ? Number(route.params.ayah) : undefined,
      }),
    },
    { path: '/mufradat', component: () => import('./pages/MufradatIndex.vue'), meta: { tab: 'mufradat', header: true } },
    { path: '/mufradat/quiz', component: () => import('./pages/MufradatQuizPage.vue') },
    { path: '/mufradat/:root', component: () => import('./pages/MufradatPage.vue'), props: true },
    { path: '/mufradat/:root/quiz', component: () => import('./pages/MufradatQuizPage.vue'), props: true },
    { path: '/read', component: () => import('./pages/ReadingTab.vue'), meta: { tab: 'reading', header: true } },
    { path: '/read/:id', component: () => import('./pages/ReadingPage.vue'), props: true },
    { path: '/dzikir', component: () => import('./pages/DzikirIndex.vue'), meta: { tab: 'dzikir', header: true } },
    { path: '/dzikir/:id', component: () => import('./pages/DzikirPage.vue'), props: true },
    { path: '/prayer-times', component: () => import('./pages/PrayerTimesPage.vue'), meta: { tab: 'prayer', header: true } },
    { path: '/calendar', component: () => import('./pages/HijriCalendarPage.vue'), meta: { tab: 'calendar', header: true } },
    { path: '/settings', component: () => import('./pages/SettingsPage.vue'), meta: { header: true } },
    { path: '/credits', component: () => import('./pages/CreditsPage.vue'), meta: { header: true } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.afterEach(to => {
  if (to.path.startsWith('/qs/') && typeof to.params.id === 'string') setLastOpened(to.params.id)
})
