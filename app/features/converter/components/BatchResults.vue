<script setup lang="ts">
import type { BatchView } from '../types'
import { formatFileSize, formatSavings } from '../../../shared/lib/format-file-size'

const { batch } = defineProps<{ batch: BatchView }>()
const emit = defineEmits<{ retry: [] }>()

const statusLabels = {
  pending: 'Ожидает',
  processing: 'Обработка',
  done: 'Готово',
  error: 'Ошибка',
}

const statusText = computed(() => {
  if (batch.phase === 'archiving') return 'Готовим ZIP-архив'
  if (batch.phase === 'converting') return 'Конвертируем изображения'
  if (batch.archive) return batch.stats.errors ? 'Архив готов, часть файлов не обработана' : 'Все файлы готовы'
  if (batch.archiveError) return 'Не удалось подготовить архив'
  return 'Обработка завершена'
})
</script>

<template>
  <section
    v-if="batch.items.length"
    class="results"
    aria-label="Результаты"
  >
    <div class="results__heading">
      <div>
        <h2>Результаты</h2>
        <p>{{ statusText }}</p>
      </div>
      <span
        v-if="!batch.busy"
        class="results__time"
      >{{ (batch.durationMs / 1000).toFixed(2) }} с</span>
    </div>

    <div class="results__progress">
      <div
        class="results__progress-label"
        role="status"
      >
        <span>Обработано <strong>{{ batch.stats.finished }} из {{ batch.items.length }}</strong></span>
        <span>{{ batch.stats.done }} готово<span v-if="batch.stats.errors"> · {{ batch.stats.errors }} с ошибками</span></span>
      </div>
      <progress
        :value="batch.stats.finished"
        :max="batch.items.length"
        aria-label="Прогресс обработки"
      />
    </div>

    <div
      v-if="batch.stats.done"
      class="summary"
    >
      <div class="summary__stat">
        <span>Исходный вес</span>
        <strong>{{ formatFileSize(batch.stats.before) }}</strong>
      </div>
      <div class="summary__stat">
        <span>После конвертации</span>
        <strong>{{ formatFileSize(batch.stats.after) }}</strong>
      </div>
      <div class="summary__stat">
        <span>Изменение веса</span>
        <strong :class="{ positive: batch.stats.savings >= 0, negative: batch.stats.savings < 0 }">{{ formatSavings(batch.stats.savings) }}</strong>
      </div>
    </div>

    <div
      v-if="batch.archive"
      class="archive"
      :class="{ 'archive--partial': batch.stats.errors }"
    >
      <div class="archive__info">
        <svg
          aria-hidden="true"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        ><path d="m5 12 4 4L19 6" /></svg>
        <div>
          <strong>{{ batch.stats.errors ? 'Архив готов — не все файлы обработаны' : 'Архив готов к скачиванию' }}</strong>
          <p>{{ batch.archive.name }} · {{ formatFileSize(batch.archive.size) }}</p>
        </div>
      </div>
      <a
        class="archive__link"
        :href="batch.archive.url"
        :download="batch.archive.name"
      >Скачать ZIP повторно</a>
    </div>
    <div
      v-if="batch.archiveError"
      class="notice notice--error"
      role="alert"
    >
      {{ batch.archiveError }}
      <button
        v-if="!batch.archive"
        type="button"
        class="text-button"
        :disabled="batch.busy"
        @click="emit('retry')"
      >
        Повторить упаковку
      </button>
    </div>
    <p
      v-if="!batch.busy && !batch.stats.done"
      class="notice notice--error"
    >
      Нет готовых файлов для ZIP.
    </p>

    <div class="file-list">
      <div
        class="file-row file-row--header"
        aria-hidden="true"
      >
        <span>Файл</span><span>До</span><span>После</span><span>Изменение</span><span>Статус</span>
      </div>
      <ul
        class="file-list__items"
        aria-label="Файлы"
      >
        <li
          v-for="item in batch.items"
          :key="item.id"
          class="file-row"
        >
          <div class="file-row__name">
            <strong :title="item.sourceName">{{ item.sourceName }}</strong>
            <span
              v-if="item.status === 'done'"
              :title="item.outputName"
            >{{ item.outputName }}</span>
            <span
              v-else-if="item.status === 'error'"
              class="negative"
            >{{ item.error }}</span>
          </div>
          <div class="file-row__metric">
            <span>До</span>{{ formatFileSize(item.originalSize) }}
          </div>
          <div class="file-row__metric">
            <span>После</span>{{ item.status === 'done' ? formatFileSize(item.result.outputSize) : '—' }}
          </div>
          <div
            class="file-row__metric"
            :class="{ positive: item.status === 'done' && item.result.savings >= 0, negative: item.status === 'done' && item.result.savings < 0 }"
          >
            <span>Изменение</span>{{ item.status === 'done' ? formatSavings(item.result.savings) : '—' }}
          </div>
          <div class="file-row__status">
            <span
              class="status"
              :class="'status--' + item.status"
            >{{ statusLabels[item.status] }}</span>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.results__progress {
  margin-bottom: 18px;
}

.results__progress-label {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 7px;
  font-size: 13px;
  color: var(--color-muted);
  margin-bottom: 7px;
}

.results__progress-label strong {
  color: var(--color-text);
}

progress {
  display: block;
  width: 100%;
  height: 6px;
  border: none;
  border-radius: var(--radius-pill);
  overflow: hidden;
  background: var(--color-border);
  accent-color: var(--color-accent);
}

progress::-webkit-progress-bar {
  background: var(--color-border);
  border-radius: var(--radius-pill);
}

progress::-webkit-progress-value {
  background: var(--color-accent);
  border-radius: var(--radius-pill);
}

progress::-moz-progress-bar {
  background: var(--color-accent);
  border-radius: var(--radius-pill);
}

.summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 14px;

  @include md {
    gap: 6px;
  }
}

.summary__stat {
  padding: 15px 18px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  min-width: 0;

  @include md {
    padding: 11px 9px;
  }
}

.summary__stat span {
  display: block;
  font-size: 12px;
  color: var(--color-muted);
  margin-bottom: 6px;

  @include md {
    font-size: 10px;
    line-height: 1.25;
    min-height: 24px;
  }
}

.summary__stat strong {
  font-size: clamp(18px, 2.5vw, 25px);
  font-variant-numeric: tabular-nums;
  font-weight: 670;
  letter-spacing: -0.7px;
  overflow-wrap: anywhere;
}

.archive {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px;
  border-radius: var(--radius-md);
  background: var(--color-accent-light);
  color: var(--color-accent);
  margin-bottom: 14px;

  @include md {
    align-items: flex-start;
    flex-direction: column;
  }
}

.archive--partial {
  background: var(--color-warning-light);
  color: var(--color-warning);
}

.archive__info {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.archive__info svg {
  flex-shrink: 0;
}

.archive__info strong {
  font-size: 14px;
}

.archive__info p {
  font-size: 12px;
  margin: 4px 0 0;
  overflow-wrap: anywhere;
}

.archive__link {
  color: inherit;
  font-weight: 650;
  font-size: 13px;
  flex-shrink: 0;
  text-underline-offset: 3px;

  @include md {
    margin-left: 32px;
  }
}

.file-list {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.file-list__items {
  margin: 0;
  padding: 0;
  list-style: none;
}

.file-row {
  display: grid;
  grid-template-columns: minmax(140px, 2.5fr) minmax(80px, 1fr) minmax(80px, 1fr) minmax(90px, 1fr) minmax(98px, 1fr);
  align-items: center;
  gap: 12px;
  padding: 13px 16px;
  font-size: 13px;
  border-bottom: 1px solid var(--color-border);

  @include md {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    padding: 13px;
  }
}

.file-row:last-child {
  border-bottom: none;
}

.file-row--header {
  color: var(--color-muted);
  background: #f3f5f2;
  border-bottom: 1px solid var(--color-border);
  font-size: 12px;
  font-weight: 600;

  @include md {
    display: none;
  }
}

.file-row__name {
  min-width: 0;

  @include md {
    grid-column: 1 / 3;
  }
}

.file-row__name strong,
.file-row__name span {
  display: block;
  overflow-wrap: anywhere;
}

.file-row__name strong {
  font-weight: 620;
}

.file-row__name span {
  font-size: 12px;
  color: var(--color-muted);
  margin-top: 4px;
}

.file-row__name span.negative {
  color: var(--color-error);
}

.file-row__metric {
  font-variant-numeric: tabular-nums;

  @include md {
    grid-row: 2;
  }
}

.file-row__metric > span {
  display: none;
  color: var(--color-muted);
  font-size: 11px;
  font-weight: 400;

  @include md {
    display: block;
    margin-bottom: 4px;
  }
}

.file-row__status {
  justify-self: start;

  @include md {
    grid-column: 3;
    grid-row: 1;
    justify-self: end;
  }
}

.status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border-radius: var(--radius-pill);
  background: #f0f1ef;
  color: var(--color-muted);
  font-size: 11px;
  padding: 5px 8px;
  white-space: nowrap;
}

.status::before {
  content: '';
  height: 6px;
  width: 6px;
  flex-shrink: 0;
  border-radius: 50%;
  background: currentColor;
}

.status--done {
  background: var(--color-accent-light);
  color: var(--color-accent);
}

.status--processing {
  background: var(--color-info-light);
  color: var(--color-info);
}

.status--error {
  background: var(--color-error-light);
  color: var(--color-error);
}
</style>
