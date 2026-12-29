<script setup lang="ts">
import type { VideoOutput } from '../types'
import { formatFileSize, formatSavings } from '../../../shared/lib/format-file-size'
import { formatVideoTime } from '../lib/video-metadata'

const props = defineProps<{ output: VideoOutput, sourceSize: number }>()
const savings = computed(() => (1 - props.output.size / props.sourceSize) * 100)
const previewError = ref(false)
watch(() => props.output.url, () => {
  previewError.value = false
})
</script>

<template>
  <section
    class="results"
    aria-label="Результат обработки видео"
  >
    <div class="results__heading">
      <div>
        <h2>Готово</h2>
        <p>{{ output.name }}</p>
      </div>
      <a
        class="primary-button"
        :href="output.url"
        :download="output.name"
      >Скачать файл</a>
    </div>

    <div class="video-result">
      <div
        v-if="!previewError"
        class="video-result__preview"
      >
        <img
          v-if="output.mimeType.startsWith('image/')"
          :src="output.url"
          alt="Результат"
          @error="previewError = true"
        >
        <video
          v-else
          :src="output.url"
          controls
          playsinline
          preload="metadata"
          @error="previewError = true"
        />
      </div>
      <p
        v-else
        class="video-result__hint"
      >
        Браузер не поддерживает предпросмотр этого формата. Файл можно скачать.
      </p>

      <div class="video-result__stats">
        <div>
          <span>До обработки</span>
          <strong>{{ formatFileSize(sourceSize) }}</strong>
        </div>
        <div>
          <span>После обработки</span>
          <strong>{{ formatFileSize(output.size) }}</strong>
        </div>
        <div>
          <span>Изменение веса</span>
          <strong :class="savings >= 0 ? 'positive' : 'negative'">{{ formatSavings(savings) }}</strong>
        </div>
      </div>

      <div class="video-result__meta">
        <span>{{ output.metadata.width }} × {{ output.metadata.height }}</span>
        <span v-if="output.metadata.duration && output.mimeType.startsWith('video/')">{{ formatVideoTime(output.metadata.duration) }}</span>
        <span>{{ output.metadata.videoCodec.toUpperCase() }}</span>
        <span v-if="output.mimeType.startsWith('video/')">{{ output.metadata.audioCodec ? 'Есть звук' : 'Без звука' }}</span>
        <span>{{ (output.durationMs / 1000).toFixed(1) }} с</span>
      </div>
      <p
        v-if="savings < 0"
        class="video-result__hint"
      >
        Файл получился больше исходного. Попробуйте уменьшить разрешение или выбрать меньший вес.
      </p>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.results__heading p {
  overflow-wrap: anywhere;
}

.video-result {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 18px;

  @include md {
    padding: 12px;
  }
}

.video-result__preview {
  display: grid;
  place-items: center;
  max-width: 520px;
  margin-bottom: 16px;
  background: var(--color-text);
  border-radius: var(--radius-md);
  overflow: hidden;

  video,
  img {
    display: block;
    max-width: 100%;
    max-height: 340px;
    object-fit: contain;
  }
}

.video-result__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;

  div {
    padding: 12px;
    min-width: 0;
    border-radius: var(--radius-sm);
    background: var(--color-bg);
  }

  span,
  strong {
    display: block;
    overflow-wrap: anywhere;
  }

  span {
    font-size: 12px;
    color: var(--color-muted);
    margin-bottom: 5px;
  }

  strong {
    font-size: clamp(15px, 2.5vw, 22px);
  }
}

.video-result__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  padding-top: 14px;
  color: var(--color-muted);
  font-size: 13px;
}

.video-result__hint {
  color: var(--color-muted);
  font-size: 13px;
  line-height: 1.5;
  margin: 14px 0 0;
}
</style>
