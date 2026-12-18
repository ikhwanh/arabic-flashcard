<script setup lang="ts">
import { RECITER } from '../lib/ayah-audio'
</script>

<template>
  <div class="nav-page settings-page">
    <section class="settings-section">
      <h3 class="settings-heading">Recitation audio</h3>
      <dl class="credits-list">
        <dt>Reciter</dt>
        <dd>Sheikh {{ RECITER }} (murattal, Hafs 'an 'Asim)</dd>
        <dt>Source</dt>
        <dd>
          Ayah-by-ayah recordings from
          <a href="https://everyayah.com/" target="_blank" rel="noopener noreferrer">EveryAyah.com</a>
        </dd>
        <dt>Used in</dt>
        <dd>Surah Breakdown, one file per ayah</dd>
      </dl>
      <p class="settings-hint">
        The recordings belong to the reciter and their publishers. They are included here unaltered,
        free of charge and for non-commercial use only, with credit to the reciter and EveryAyah.com.
        Rights holders who want a recording removed can
        <a href="https://github.com/ikhwanh/arabic-flashcard/issues" target="_blank" rel="noopener noreferrer">open an issue on GitHub</a>.
      </p>
    </section>

    <section class="settings-section">
      <h3 class="settings-heading">Mufradat sources</h3>
      <dl class="credits-list">
        <dt>Dictionaries</dt>
        <dd>Ibn Faris (d. 395 H), Maqayis al-Lughah · Ar-Raghib al-Isfahani (d. 502 H), Al-Mufradat fi Gharib al-Qur'an</dd>
        <dt>Text</dt>
        <dd>
          Arabic quotes from the
          <a href="https://github.com/OpenITI/RELEASE" target="_blank" rel="noopener noreferrer">OpenITI corpus</a>
          (Open Islamicate Texts Initiative)
        </dd>
        <dt>Quran text</dt>
        <dd>Uthmani script via <a href="https://alquran.cloud/" target="_blank" rel="noopener noreferrer">AlQuran Cloud</a></dd>
      </dl>
      <p class="settings-hint">
        The Indonesian explanations and translations are written for this app. They are a learning aid,
        not a translation of either book.
      </p>
    </section>

    <section class="settings-section">
      <h3 class="settings-heading">Prayer times</h3>
      <dl class="credits-list">
        <dt>Library</dt>
        <dd>
          <a href="https://github.com/batoulapps/adhan-js" target="_blank" rel="noopener noreferrer">Adhan JavaScript</a>
          by Batoul Apps (MIT license)
        </dd>
        <dt>Method</dt>
        <dd>Kemenag RI parameters: Fajr 20°, Isha 18°, Shafi'i Asr, 2-minute ihtiyat</dd>
        <dt>Calendar</dt>
        <dd>Umm al-Qura, from the browser's built-in calendar support</dd>
      </dl>
    </section>
  </div>
</template>
