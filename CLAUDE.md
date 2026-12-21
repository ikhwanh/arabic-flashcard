# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

A Quranic Arabic learning SPA (word-by-word Quran and dzikir readers, plus prayer times and a Hijri calendar), built with Vue 3 (`<script setup lang="ts">` SFCs) + vue-router + Vite. Translations are in Indonesian. Deployed to GitHub Pages — pushes to `main` auto-build and deploy via [.github/workflows/deploy.yml](.github/workflows/deploy.yml).

## Language conventions

- **Generated content** (word meanings, verse translations, any user-facing data) must be in **Indonesian**.
- **UI elements** (labels, buttons, headings, navigation, prompts in the interface) must be in **English**, except the header tab labels, which are in **Indonesian**.

## Commands

```bash
npm run dev                      # Vite dev server
npm run build                    # vue-tsc type-check + vite build + copy index.html → 404.html (base path /arabic-flashcard/)
npm run preview                  # serve the production build
npm run generate-qs-manifest     # rebuild src/data/qs-breakdown/qs-manifest.json from all breakdown files
npm run fetch-qs-audio           # download missing per-ayah recitation MP3s for all breakdown passages into public/audio/husary/
npm run generate-reading-manifest # rebuild src/data/reading/reading-manifest.json from all reading files
npm run generate-dzikir-manifest # rebuild src/data/dzikir/dzikir-manifest.json from all dzikir files
npm run generate-mufradat-manifest # sort mufradat entries, rebuild mufradat-manifest.json and mufradat-roots.json
npm run check-mufradat           # verify every mufradat example is a verbatim slice of its ayah (--fix repairs mark order)
```

There is no test runner or linter; `vue-tsc` (run as part of `build`) is the only static check, and it covers `.vue` files. `tsconfig.json` enables `noUnusedLocals` / `noUnusedParameters`, so unused symbols fail the build.

## Architecture

**Path-based routing.** [src/router.ts](src/router.ts) uses vue-router with `createWebHistory(import.meta.env.BASE_URL)`. GitHub Pages has no SPA fallback, so `npm run build` copies `dist/index.html` to `dist/404.html` to serve deep links. Old hash URLs (`#qs/<id>`) are rewritten to their path equivalent at the top of `router.ts`, before the router reads the URL. Unknown paths (including the removed flashcard `/deck/…` and `/test/…` routes) redirect to `/`, which redirects to `/qs`. Routes (page components in [src/pages/](src/pages/)):
- `/qs` → Surah Breakdown index (`BreakdownIndex.vue`). It has a "Continue" link to the last opened passage and a search box that matches surah number, name, title and description. Passages can be bookmarked per card, with a "Bookmarked only" filter
- `/qs/:id` → word-by-word verse reader (`QsBreakdownPage.vue`)
- `/qs/:id/quiz` → per-passage meaning quiz; each answer reveals the word's detail card (`QsQuizPage.vue`)
- `/qs/:id/game/:ayah?` → word-ordering game for the passage or one ayah (`QsGamePage.vue`)
- `/mufradat` → **Mufradat** tab: root dictionary index grouped by letter, with search by root, Arabic word or Indonesian meaning (`MufradatIndex.vue`)
- `/mufradat/:root` → one root entry; `:root` is the root's letters without spaces, hamza folded to ء (`MufradatPage.vue`)
- `/mufradat/:root/quiz` → practice for one root: its asl, then the meaning of each word (`MufradatQuizPage.vue`)
- `/mufradat/quiz` → review of 10 questions, weakest items first, mixing root, meaning and asl questions (same page)
- `/read` → **Yasin** tab. It renders the first reading surah inline (`ReadingTab.vue` → `ReadingPage.vue` with `embedded`), falling back to an empty-state grid when there is no reading data
- `/read/:id` → fluent Quran reader (`ReadingPage.vue`)
- `/dzikir` → Prayer and Dzikir index (`DzikirIndex.vue`)
- `/dzikir/:id` → prayer recitation / morning-evening dzikir reader (`DzikirPage.vue`)
- `/prayer-times` → **Prayer Times** tab: today's schedule with next-prayer countdown, plus a monthly table (`PrayerTimesPage.vue`)
- `/calendar` → **Calendar** tab: Hijri month grid with Gregorian dates, Islamic days and sunnah fasting days (`HijriCalendarPage.vue`)
- `/settings` → theme, Hijri date adjustment, reset all progress (`SettingsPage.vue`)
- `/credits` → recitation audio attribution (`CreditsPage.vue`), linked from the footer, Settings and the breakdown reader

`scrollBehavior` centers the passage's card when you return to `/qs` from any `/qs/:id…` page, whether by the reader's Back button or by browser history. Otherwise it restores the saved position on history navigation and scrolls to the top on a new one. Pages load their data after mounting, so a saved position is applied once the page is tall enough to reach it (or after a second). A `router.afterEach` records the last opened passage.

[src/App.vue](src/App.vue) is the shell: header with six tabs — **Bedah Surah** (`/qs`), **Mufradat** (`/mufradat`), **Yasin** (`/read`), **Dzikir** (`/dzikir`), **Jadwal Shalat** (`/prayer-times`), **Kalender Hijriah** (`/calendar`) — plus the settings button and footer. Route `meta: { tab, header }` decides the active tab and whether the header shows (readers hide it). The active tab comes from the route, not internal state, so each reader's back button returns to the right tab. `<RouterView :key="route.fullPath">` remounts the page on every navigation, including param-only changes.

**PWA / offline.** [vite.config.ts](vite.config.ts) configures `vite-plugin-pwa`:
- **Install:** the manifest lives in the config. Icons are PNGs in `public/` (`pwa-*`, `maskable-icon-512x512.png`, `apple-touch-icon-180x180.png`, `favicon-64x64.png`).
- **Offline:** the generated Workbox service worker precaches *every* build asset, including all lazy surah/dzikir data chunks, the fonts and the ayah audio, so the whole app works offline after the first load. Its navigation fallback serves `index.html` for deep links.
- **Updates:** `registerType: 'prompt'`. [src/components/ReloadPrompt.vue](src/components/ReloadPrompt.vue) shows a toast when a new version is waiting or the app is first ready offline, and checks for updates hourly. Never switch to auto-reload, because it would interrupt quizzes in progress.
- **Dev:** the service worker only exists in `npm run build` output. Test offline behavior against a build, not `npm run dev`.

**Surah Breakdown** is the main learning module. It renders a contiguous range of Quran verses for *reading comprehension*: each verse shows full Arabic + Indonesian translation, and tapping any word reveals a gentle, beginner-level grammar card (`ism`/`fi'l`/`harf` type, root, contextual meaning, optional note, and for `fi'l` words the past/present/future/command conjugation forms). Data lives in [src/data/qs-breakdown/](src/data/qs-breakdown/) as `{surah}_{from}-{to}.json` files (one passage per file), normalized by [src/data/qs-breakdown/index.ts](src/data/qs-breakdown/index.ts); `qs-manifest.json` is generated, never hand-edited. Generate new passages with the `/qs-breakdown <surah> <from> <to>` command ([.claude/commands/qs-breakdown.md](.claude/commands/qs-breakdown.md)), then run `npm run generate-qs-manifest` and `npm run fetch-qs-audio`.

Each verse has a listen button that plays Sheikh Mahmoud Khalil Al-Husary's murattal recitation (`useAyahAudio` in [src/lib/ayah-audio.ts](src/lib/ayah-audio.ts)). The MP3s are committed in `public/audio/husary/` as `{SSS}{AAA}.mp3` (zero-padded surah + ayah), downloaded from EveryAyah's `Husary_64kbps` set. EveryAyah publishes no license. The terms are: keep the files byte-for-byte unaltered (no trimming or re-encoding), keep the app non-commercial, and keep the attribution on `/credits`. Playback goes through `fetch` → blob URL, not `<audio src>`, because the precache answers the Range requests `<audio>` sends with a full 200 that Safari won't play.

**Mufradat** ([src/pages/MufradatPage.vue](src/pages/MufradatPage.vue)) is a Quranic vocabulary dictionary by root, from an *ishtiqaq* perspective. Each entry opens with the root's core meaning (*asl*), after Ibn Faris's *Maqayis al-Lughah*, with Ar-Raghib's *Al-Mufradat* for Quranic usage. Short verbatim Arabic quotes from both books come from the OpenITI corpus. Then each derived word shows its wazn, meaning, how it branches from the asl, and a verbatim slice of an ayah. Everything Indonesian is our own writing, never a published translation of either book.
- **Data:** [src/data/mufradat/](src/data/mufradat/) holds one `{NN}.json` per first root letter (`01` alif/hamza … `28` ya, hijaiyah order), each `{ entries: MufradatEntry[] }`. `mufradat-manifest.json` (for the index) and `mufradat-roots.json` (just the roots) are generated, never hand-edited.
- **Lookup:** `rootKey` in [src/data/mufradat/roots.ts](src/data/mufradat/roots.ts) folds every hamza form to ء, because the breakdown data writes `أ ر ض` and `ء ر ض` interchangeably. `roots.ts` is kept apart from `index.ts` so the breakdown reader can check for an entry without bundling the manifest. Only the reader passes `rootTo` to `WordDetail`; the quiz does not, so a tap cannot leave a quiz in progress.
- **Generating:** use the `/mufradat <root…>` or `/mufradat qs <passage-id>` command ([.claude/commands/mufradat.md](.claude/commands/mufradat.md)). `node scripts/mufradat-source.js "<root>"` prints both books' entries from OpenITI texts cached in `.cache/` (gitignored). Then run `npm run check-mufradat -- --fix` and `npm run generate-mufradat-manifest`.

**Yasin** ([src/pages/ReadingPage.vue](src/pages/ReadingPage.vue)) is a separate, lighter reading module: a full surah rendered as Arabic only (no inline translation), where tapping any word reveals *just* its meaning (transliteration + Indonesian meaning) — no grammar, root, forms, or notes. Data lives in [src/data/reading/](src/data/reading/) as `{surah}_1-{ayahCount}.json` (one file per surah, full span), with minimal per-word `{ arabic, transliteration, meaning }`, normalized by [src/data/reading/index.ts](src/data/reading/index.ts); `reading-manifest.json` is generated, never hand-edited. Generate/extend a surah with the `/quran-reading <surah> [<from>] [<to>]` command ([.claude/commands/quran-reading.md](.claude/commands/quran-reading.md)) — batches merge into the one per-surah file — then run `npm run generate-reading-manifest`.

**Prayer and Dzikir** ([src/pages/DzikirPage.vue](src/pages/DzikirPage.vue)) is a parallel of the Yasin reader for prayer recitations (bacaan shalat) and morning/evening remembrances (dzikir pagi/petang). Same word-by-word tap-to-reveal interaction (reusing the `qs-*` classes), but each item is a repeated remembrance rather than a numbered ayat: the per-item badge shows the recitation count (e.g. `3×`) instead of an ayah number, with an optional item `title` and `source`. Morning/evening content is sourced from **Hisnul Muslim**; prayer recitations use the wording common in Indonesia. Prayer items whose action or recitation is an essential element of prayer (rukun, **Shafi'i**) carry `rukun: { part: 'action' | 'recitation' | 'both', note }`, rendered as a tappable tag. Data lives in [src/data/dzikir/](src/data/dzikir/) as numeric-prefixed files (`1.json` = morning, `2.json` = evening, `3.json` = prayer), each `{ meta: { id, time: 'prayer' | 'morning' | 'evening', title, description }, items: [{ title?, repeat, hadith?: { reference, arabic?, content }, rukun?, arabic, words: [{ arabic, transliteration, meaning }] }] }`, normalized by [src/data/dzikir/index.ts](src/data/dzikir/index.ts). The item `arabic` must split on spaces into exactly the `words[]` tokens in order. Generate/extend a set with the `/dzikir <prayer|morning|evening> [<from>] [<to>]` command ([.claude/commands/dzikir.md](.claude/commands/dzikir.md)), then run `npm run generate-dzikir-manifest`; `dzikir-manifest.json` is generated, never hand-edited.

**Prayer Times** is computed offline, with no API. [src/lib/prayer-times.ts](src/lib/prayer-times.ts) wraps the `adhan` library with Kemenag RI parameters:
- Fajr 20°, Isha 18°, Shafi'i Asr
- a 2-minute ihtiyat added to each prayer and subtracted from sunrise
- Imsak = Fajr − 10 min
- Dhuha at sun altitude 4.5°, which adhan doesn't provide, so it is derived from sunrise

The location is a bundled Indonesian city ([src/data/cities.ts](src/data/cities.ts), each with its IANA timezone) or the device's GPS. It is stored in localStorage as `prayer_location`. Times are formatted in the location's timezone, so a WITA/WIT city shows its own local time.

**Hijri Calendar**: [src/lib/hijri.ts](src/lib/hijri.ts) converts dates with the browser's `Intl` `islamic-umalqura` calendar.
- A user adjustment of −2…+2 days (localStorage `hijri_adjust`, set in Settings) shifts every date, for when the Indonesian rukyat/MABIMS announcement differs from Umm al-Qura.
- Calendar days are UTC-noon `Date`s so whole-day arithmetic never crosses a boundary.
- Notable days and sunnah fasting days are in [src/data/hijri-events.ts](src/data/hijri-events.ts).

"Reset all progress" clears neither `prayer_location` nor `hijri_adjust`.

Shared code:
- [src/components/](src/components/):
  - `ArabicLine` — waqaf-aware tappable word line, used by all three readers
  - `WordSheet` — bottom sheet with Escape/backdrop close
  - `WordDetail` — word meaning card; shows grammar fields when present
  - `QuizRunner` — question/answer/result flow for the breakdown and Mufradat quizzes
  - `ConfirmDialog`, `ErrorPage`, `IndexCard`
- [src/lib/](src/lib/):
  - `progress.ts` — every localStorage score key, plus reset
  - `mufradat-progress.ts` — per-word Mufradat progress (localStorage `mufradat_progress`), Leitner boxes 0–5 with no due dates, so skipped days never build a backlog. Right moves up one box (at most once a day), wrong drops to box 1; box 4+ counts as learned. Ids keep the harakat, since they are often all that tells two words of a root apart. Opened root pages are recorded in `mufradat_opened`, so the review draws new words from them and only 2 from roots never opened
  - `bookmarks.ts` — bookmarked breakdown passages and the "Bookmarked only" filter (localStorage; not cleared by "Reset all progress")
  - `last-opened.ts` — the last opened breakdown passage, for the index's "Continue" link (localStorage `qs_last_opened`; not cleared by "Reset all progress")
  - `quiz.ts` — breakdown quiz question building, and the `Question` shape `QuizRunner` renders
  - `mufradat-quiz.ts` — Mufradat practice and review questions. A quiz never asks two questions about one word, because the card shown after an answer reveals both its meaning and its root. For the same reason a "which root?" question is the only question on its root; otherwise a root can have up to 3 questions in one review. Wrong options for "which root?" are built from the word's own letters, so spotting which option appears in the word gives nothing away. The review picks missed items first, then items being learned, then new ones, plus 2 learned ones
  - `qs-rounds.ts` — game rounds and `isVersePlayable`
  - `arabic.ts` — tokenizing a line into words, waqaf marks and ayah separators
  - `random.ts`
- [src/theme.ts](src/theme.ts) stays a framework-agnostic module that applies the theme to `document.documentElement`.
- Arabic text uses one self-hosted font, LPMQ Isep Misbah (the Kemenag mushaf font), declared in `src/style.css`. The bundled copy is patched to map U+0671 (alef wasla) to the plain alef glyph, because upstream has no glyph for it, and to fix the `allahumma` ligature (upstream draws the vowel marks into the glyph and has no mark anchors for it, so `اللَّهُمَّ` showed doubled marks). A `ccmp` ligature also turns fatha + dagger alif (U+064E U+0670, as in Uthmani `هَٰذَا`) into the dagger alif alone, because upstream draws the two marks on top of each other. Two more `ccmp` ligatures turn the Uthmani silah marks into the Indonesian ones: damma + small waw (U+064F U+06E5, as in `لَهُۥ`) becomes the inverted damma U+0657, and kasra + small yeh (U+0650 U+06E6, as in `بِهِۦ`) becomes the vertical kasra U+0656. Upstream draws nothing for U+06E5/U+06E6 but gives them a full advance width, so they showed as a gap that split the word. Upstream also has blank glyphs for the Arabic comma, semicolon and question mark (U+060C, U+061B, U+061F); the `@font-face` `unicode-range` leaves them out so a fallback font draws them.

`src/style.css` is a single global stylesheet. Components use its class names and have no scoped styles. Scores persist in `localStorage`. Vue can't observe localStorage, so derived views recompute from it on mount. JSON content is rendered with `{{ }}` interpolation. None of it contains HTML.
