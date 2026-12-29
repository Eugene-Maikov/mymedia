<script setup lang="ts">
import FileDropzone from '../../../shared/components/FileDropzone.vue'
import { useResizeBatch } from '../composables/useResizeBatch'
import { DEFAULT_RESIZE_SETTINGS } from '../lib/resize-plan'
import { formatFileSize } from '../../../shared/lib/format-file-size'
import type { ResizeSettings } from '../types'

const settings = reactive<ResizeSettings>({ ...DEFAULT_RESIZE_SETTINGS })
const { files, items, busy, archiving, attempted, archive, archiveError, finished, selectFiles, resetResults, process, pack } = useResizeBatch()
const mounted = ref(false)
onMounted(() => {
  mounted.value = true
})
const valid = computed(() => Number.isSafeInteger(settings.pixels) && settings.pixels > 0)
const errors = computed(() => items.value.filter(item => item.status === 'error').length)
const ready = computed(() => items.value.filter(item => item.status === 'done').length)
watch(settings, () => {
  if (!busy.value) resetResults()
})
</script>

<template>
  <main class="workspace">
    <PageIntro
      tag="Размер изображений"
      title="Resize"
    />
    <FileDropzone
      :busy="!mounted || busy"
      :compact="files.length > 0"
      accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
      hint="JPG, PNG и WebP · можно сразу несколько"
      @files="selectFiles"
    />
    <form
      class="resize-settings"
      @submit.prevent="process({ ...settings })"
    >
      <div class="resize-settings__fields">
        <label class="resize-settings__field">
          <span>Уменьшить по</span>
          <select
            v-model="settings.mode"
            :disabled="busy"
          >
            <option value="longest">Длинной стороне</option>
            <option value="width">Ширине</option>
            <option value="height">Высоте</option>
          </select>
        </label>
        <label class="resize-settings__field">
          <span>Максимальный размер, px</span>
          <input
            v-model.number="settings.pixels"
            type="number"
            min="1"
            step="1"
            required
            :disabled="busy"
          >
        </label>
        <button
          class="primary-button"
          type="submit"
          :disabled="!mounted || busy || !valid || !files.length"
        >
          {{ busy ? 'Обработка…' : 'Уменьшить и скачать ZIP' }}
        </button>
      </div>
      <div class="resize-settings__presets">
        <button
          v-for="size in [1280, 1920, 2560]"
          :key="size"
          type="button"
          :disabled="busy"
          :aria-pressed="settings.pixels === size"
          @click="settings.pixels = size"
        >
          {{ size }} px
        </button>
      </div>
      <p>Пропорции и формат сохраняются. Маленькие фото не увеличиваются и не перекодируются.</p>
    </form>
    <section
      v-if="items.length"
      class="results"
      aria-label="Файлы Resize"
    >
      <div class="results__heading">
        <div>
          <h2>Файлы ({{ items.length }})</h2>
          <p role="status">
            {{ archiving ? 'Готовим ZIP' : busy ? `Обработано ${finished} из ${items.length}` : attempted ? `Готово: ${ready} · ошибок: ${errors}` : 'Готовы к обработке' }}
          </p>
        </div>
        <a
          v-if="archive"
          class="primary-button"
          :href="archive.url"
          :download="archive.name"
        >Скачать ZIP повторно</a>
      </div>
      <progress
        v-if="busy"
        :value="finished"
        :max="items.length"
        aria-label="Прогресс обработки"
      />
      <p
        v-if="archiveError"
        class="notice notice--error"
        role="alert"
      >
        {{ archiveError }}
        <button
          class="text-button"
          type="button"
          :disabled="busy"
          @click="pack"
        >
          Повторить упаковку
        </button>
      </p>
      <ul class="resize-list">
        <li
          v-for="item in items"
          :key="item.id"
          class="resize-list__row"
        >
          <div class="resize-list__name">
            <strong>{{ item.name }}</strong>
            <span
              v-if="item.error"
              class="negative"
            >{{ item.error }}</span>
          </div>
          <div class="resize-list__metric">
            {{ formatFileSize(item.size) }}<template v-if="item.result">
              → {{ formatFileSize(item.result.size) }}
            </template>
          </div>
          <div
            v-if="item.result"
            class="resize-list__dimensions"
          >
            {{ item.result.before.width }} × {{ item.result.before.height }}<template v-if="!item.result.unchanged">
              → {{ item.result.after.width }} × {{ item.result.after.height }}
            </template>
          </div>
          <span :class="{ positive: item.status === 'done', negative: item.status === 'error' }">{{ item.result?.unchanged ? 'Без изменений' : { pending: 'Ожидает', processing: 'Обработка', done: 'Готово', error: 'Ошибка' }[item.status] }}</span>
        </li>
      </ul>
    </section>
  </main>
</template>

<style lang="scss" scoped>
.resize-settings {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 18px;
  margin-top: 14px;

  p {
    margin: 12px 0 0;
    color: var(--color-muted);
    font-size: 13px;
  }
}

.resize-settings__fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr)) auto;
  gap: 12px;
  align-items: end;

  .primary-button {
    align-self: end;
    min-height: 42px;
  }

  @include md {
    grid-template-columns: 1fr;
  }
}

.resize-settings__field {
  display: grid;
  gap: 6px;
  min-width: 0;
  color: var(--color-muted);
  font-size: 13px;

  select,
  input {
    width: 100%;
    min-height: 42px;
    padding: 9px 12px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
    font-size: 14px;
  }
}

.resize-settings__presets {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 12px;

  button {
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    color: var(--color-muted);
    background: var(--color-surface);
    padding: 6px 10px;
    font-size: 12px;
    cursor: pointer;

    &[aria-pressed='true'] {
      border-color: var(--color-accent);
      color: var(--color-accent);
      background: var(--color-accent-light);
    }
  }
}

progress {
  width: 100%;
  height: 6px;
  margin-bottom: 12px;
  accent-color: var(--color-accent);
}

.results__heading {
  flex-wrap: wrap;
}

.resize-list {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.resize-list__row {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1.6fr) minmax(0, 105px);
  align-items: center;
  gap: 10px;
  padding: 13px 16px;
  border-bottom: 1px solid var(--color-border);
  font-size: 13px;
  overflow-wrap: anywhere;

  &:last-child {
    border-bottom: 0;
  }

  @include md {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding: 12px;
  }
}

.resize-list__name {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.resize-list__metric,
.resize-list__dimensions {
  font-variant-numeric: tabular-nums;
  color: var(--color-muted);
}
</style>
