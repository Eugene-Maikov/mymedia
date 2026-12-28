<script setup lang="ts">
import type { FaviconOutput } from '../composables/useFaviconGenerator'
import { formatFileSize } from '../../../shared/lib/format-file-size'

const { output } = defineProps<{ output: FaviconOutput, busy: boolean }>()
const emit = defineEmits<{ switchBackground: [] }>()
const previewAsset = computed(() => output.assets.find(asset => asset.name === 'preview.png'))
const iconAssets = computed(() => output.assets.filter(asset => asset.name !== 'preview.png' && asset.name !== 'manifest.json'))
</script>

<template>
  <section
    class="results"
    aria-label="Комплект фавиконок"
  >
    <div class="results__heading">
      <div>
        <h2>Комплект готов</h2>
        <p>{{ output.assets.length }} файлов · {{ formatFileSize(output.archive.size) }}</p>
      </div>
      <a
        class="primary-button"
        :href="output.archive.url"
        download="favicons.zip"
      >Скачать ZIP</a>
    </div>

    <p
      v-if="output.package.maskWarning"
      class="notice notice--mask"
    >
      {{ output.package.maskWarning }}
    </p>

    <ul
      class="favicon-files"
      aria-label="Файлы комплекта"
    >
      <li
        v-if="previewAsset"
        class="favicon-file"
      >
        <div class="favicon-file__thumb favicon-file__thumb--preview">
          <img
            :src="previewAsset.url"
            alt="Preview 1200 × 630"
          >
        </div>
        <div class="favicon-file__info">
          <a
            :href="previewAsset.url"
            download="preview.png"
          >preview.png</a>
          <span>1200 × 630 · {{ formatFileSize(previewAsset.size) }} · {{ output.package.previewBackground === '#ffffff' ? 'белый фон' : 'чёрный фон' }}</span>
        </div>
        <button
          type="button"
          class="text-button favicon-file__action"
          :disabled="busy"
          @click="emit('switchBackground')"
        >
          Сменить фон
        </button>
      </li>
      <li
        v-for="asset in iconAssets"
        :key="asset.name"
        class="favicon-file"
      >
        <div class="favicon-file__thumb">
          <img
            :src="asset.url"
            :alt="asset.name"
          >
        </div>
        <div class="favicon-file__info">
          <a
            :href="asset.url"
            :download="asset.name"
          >{{ asset.name }}</a>
        </div>
        <span class="favicon-file__size">{{ formatFileSize(asset.size) }}</span>
      </li>
    </ul>

    <details class="favicon-manifest">
      <summary>manifest.json</summary>
      <pre>{{ output.manifest }}</pre>
    </details>
  </section>
</template>

<style lang="scss" scoped>
.notice--mask {
  background: var(--color-warning-light);
  color: var(--color-warning);
}

.favicon-files {
  margin: 0;
  padding: 0;
  list-style: none;
  overflow: hidden;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.favicon-file {
  display: grid;
  grid-template-columns: 82px minmax(0, 1fr) auto;
  gap: 13px;
  align-items: center;
  min-height: 58px;
  padding: 7px 14px;
  border-bottom: 1px solid var(--color-border);

  @include md {
    grid-template-columns: 64px minmax(0, 1fr) auto;
    gap: 9px;
    padding: 7px 10px;
  }
}

.favicon-file:last-child {
  border-bottom: 0;
}

.favicon-file__thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 82px;
  height: 44px;
  overflow: hidden;
  border-radius: var(--radius-xs);
  background: repeating-conic-gradient(#dce2dc 0 25%, #f3f5f3 0 50%) 0 / 12px 12px;

  @include md {
    width: 64px;
    height: 38px;
  }
}

.favicon-file__thumb img {
  display: block;
  width: 38px;
  height: 38px;
  object-fit: contain;

  @include md {
    width: 34px;
    height: 34px;
  }
}

.favicon-file__thumb--preview img {
  width: 82px;
  height: 44px;

  @include md {
    width: 64px;
    height: 38px;
  }
}

.favicon-file__info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.favicon-file__info a {
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;
  text-underline-offset: 2px;
}

.favicon-file__info span,
.favicon-file__size {
  color: var(--color-muted);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.favicon-file__size {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.favicon-file__action {
  color: var(--color-accent);
  font-size: 12px;
  white-space: nowrap;
  padding: 4px 0;

  @include md {
    grid-column: 2;
    justify-self: start;
  }
}

.favicon-manifest {
  margin-top: 16px;
  padding: 16px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.favicon-manifest summary {
  cursor: pointer;
  font-weight: 600;
}

.favicon-manifest pre {
  overflow: auto;
  font-size: 13px;
}

@include md {
  .favicon-file:has(.favicon-file__action) {
    grid-template-columns: 64px minmax(0, 1fr);
  }
}
</style>
