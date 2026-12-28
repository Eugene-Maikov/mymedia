<script setup lang="ts">
import { formatFileSize, formatSavings } from './utils/format-file-size'

const { items, processing, archiving, archive, archiveError, durationMs, doneCount, errorCount, finishedCount, processFiles, packSuccessfulFiles } = useImageBatch()
const busy = computed(() => processing.value || archiving.value)
const totals = computed(() => {
  let before = 0
  let after = 0
  for (const item of items.value) {
    if (!item.result) continue
    before += item.originalSize
    after += item.result.outputSize
  }
  return { before, after, savings: before ? (1 - after / before) * 100 : 0 }
})

const statusLabels = {
  pending: 'Ожидает',
  processing: 'Обработка',
  done: 'Готово',
  error: 'Ошибка',
}

const statusText = computed(() => {
  if (archiving.value) return 'Готовим ZIP-архив'
  if (processing.value) return 'Конвертируем изображения'
  if (archive.value) return errorCount.value ? 'Архив готов, часть файлов не обработана' : 'Все файлы готовы'
  if (archiveError.value) return 'Не удалось подготовить архив'
  return 'Обработка завершена'
})

useHead({
  title: 'MyMedia — конвертер изображений',
  meta: [{ name: 'description', content: 'Локальная конвертация JPG и PNG в WebP с автоматическим скачиванием ZIP.' }],
})
</script>

<template>
  <NuxtRouteAnnouncer />
  <div class="page" @dragover.prevent @drop.prevent>
    <header class="site-header">
      <div class="site-header__inner">
        <div class="brand">
          <span class="brand__mark" aria-hidden="true">M</span>
          MyMedia
        </div>
        <span class="privacy"><span class="privacy__dot" />Файлы остаются на устройстве</span>
      </div>
    </header>

    <main class="workspace">
      <section class="intro">
        <div class="intro__tag">Конвертация изображений</div>
        <h1>JPG и PNG в WebP</h1>
        <p>Меньше вес, то же разрешение. Просто добавьте файлы, ZIP с готовыми изображениями скачается автоматически.</p>
      </section>

      <FileDropzone :busy="busy" :compact="items.length > 0" @files="processFiles" />

      <section v-if="items.length" class="results" aria-label="Результаты">
        <div class="results__heading">
          <div>
            <h2>Результаты</h2>
            <p>{{ statusText }}</p>
          </div>
          <span v-if="!busy" class="results__time">{{ (durationMs / 1000).toFixed(2) }} с</span>
        </div>

        <div class="results__progress">
          <div class="results__progress-label" role="status">
            <span>Обработано <strong>{{ finishedCount }} из {{ items.length }}</strong></span>
            <span>{{ doneCount }} готово<span v-if="errorCount"> · {{ errorCount }} с ошибками</span></span>
          </div>
          <progress :value="finishedCount" :max="items.length" aria-label="Прогресс обработки" />
        </div>

        <div v-if="doneCount" class="summary">
          <div class="summary__stat">
            <span>Исходный вес</span>
            <strong>{{ formatFileSize(totals.before) }}</strong>
          </div>
          <div class="summary__stat">
            <span>После конвертации</span>
            <strong>{{ formatFileSize(totals.after) }}</strong>
          </div>
          <div class="summary__stat">
            <span>Изменение веса</span>
            <strong :class="{ positive: totals.savings >= 0, negative: totals.savings < 0 }">{{ formatSavings(totals.savings) }}</strong>
          </div>
        </div>

        <div v-if="archive" class="archive" :class="{ 'archive--partial': errorCount }">
          <div class="archive__info">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6" /></svg>
            <div>
              <strong>{{ errorCount ? 'Архив готов — не все файлы обработаны' : 'Архив готов к скачиванию' }}</strong>
              <p>{{ archive.name }} · {{ formatFileSize(archive.size) }}</p>
            </div>
          </div>
          <a class="archive__link" :href="archive.url" :download="archive.name">Скачать ZIP повторно</a>
        </div>
        <div v-if="archiveError" class="notice notice--error" role="alert">
          {{ archiveError }}
          <button v-if="!archive" type="button" class="text-button" :disabled="busy" @click="packSuccessfulFiles">Повторить упаковку</button>
        </div>
        <p v-if="!busy && !doneCount" class="notice notice--error">Нет готовых файлов для ZIP.</p>

        <div class="file-list">
          <div class="file-row file-row--header" aria-hidden="true">
            <span>Файл</span><span>До</span><span>После</span><span>Изменение</span><span>Статус</span>
          </div>
          <ul class="file-list__items" aria-label="Файлы">
            <li v-for="item in items" :key="item.id" class="file-row">
              <div class="file-row__name">
                <strong :title="item.sourceName">{{ item.sourceName }}</strong>
                <span v-if="item.result" :title="item.outputName">{{ item.outputName }}</span>
                <span v-else-if="item.error" class="negative">{{ item.error }}</span>
              </div>
              <div class="file-row__metric"><span>До</span>{{ formatFileSize(item.originalSize) }}</div>
              <div class="file-row__metric"><span>После</span>{{ item.result ? formatFileSize(item.result.outputSize) : '—' }}</div>
              <div class="file-row__metric" :class="{ positive: item.result && item.result.savings >= 0, negative: item.result && item.result.savings < 0 }">
                <span>Изменение</span>{{ item.result ? formatSavings(item.result.savings) : '—' }}
              </div>
              <div class="file-row__status"><span class="status" :class="'status--' + item.status">{{ statusLabels[item.status] }}</span></div>
            </li>
          </ul>
        </div>
      </section>
    </main>
  </div>
</template>

<style src="./assets/css/main.css"></style>
