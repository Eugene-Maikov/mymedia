<script setup lang="ts">
import type { VideoMetadata } from '../types'
import { formatFileSize } from '../../../shared/lib/format-file-size'
import { formatVideoTime } from '../lib/video-metadata'

const props = defineProps<{ file: File | null, metadata: VideoMetadata | null, disabled: boolean }>()
const emit = defineEmits<{ select: [file: File] }>()
const input = ref<HTMLInputElement | null>(null)
const dragDepth = ref(0)

function onSelect(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = ''
  if (file && !props.disabled) emit('select', file)
}

function onDrop(event: DragEvent) {
  dragDepth.value = 0
  const file = event.dataTransfer?.files[0]
  if (file && !props.disabled) emit('select', file)
}
</script>

<template>
  <section
    class="video-source"
    :class="{ 'video-source--dragging': dragDepth > 0 && !disabled }"
    @dragenter.prevent="dragDepth++"
    @dragleave.prevent="dragDepth = Math.max(0, dragDepth - 1)"
    @dragover.prevent
    @drop.prevent="onDrop"
  >
    <input
      ref="input"
      type="file"
      accept="video/*,.mp4,.mov,.webm,.mkv,.avi,.m4v,.mpeg,.mpg,.ts,.m2ts"
      :disabled="disabled"
      hidden
      @change="onSelect"
    >
    <button
      class="video-source__button"
      type="button"
      :disabled="disabled"
      @click="input?.click()"
    >
      <span
        class="video-source__icon"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          width="26"
          height="26"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <rect
            x="3"
            y="5"
            width="18"
            height="14"
            rx="2"
          />
          <path d="m10 9 5 3-5 3z" />
        </svg>
      </span>
      <span class="video-source__content">
        <strong>{{ file ? file.name : 'Перетащите видео сюда' }}</strong>
        <span>{{ file ? formatFileSize(file.size) : 'MP4, MOV, WebM, MKV и другие видеоформаты' }}</span>
      </span>
      <span class="video-source__action">{{ file ? 'Заменить' : 'Выбрать файл' }}</span>
    </button>

    <div
      v-if="metadata"
      class="video-source__metrics"
    >
      <span>{{ metadata.width }} × {{ metadata.height }}</span>
      <span>{{ formatVideoTime(metadata.duration) }}</span>
      <span v-if="metadata.fps">{{ Math.round(metadata.fps * 10) / 10 }} FPS</span>
      <span>{{ metadata.videoCodec.toUpperCase() }}</span>
      <span>{{ metadata.audioCodec ? 'Есть звук' : 'Без звука' }}</span>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.video-source {
  background: var(--color-surface);
  border: 1.5px dashed var(--color-border);
  border-radius: var(--radius-lg);
  overflow: hidden;
}

.video-source--dragging {
  border-color: var(--color-accent);
  background: var(--color-accent-light);
}

.video-source__button {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  min-height: 104px;
  padding: 20px;
  background: transparent;
  border: 0;
  color: var(--color-text);
  text-align: left;
  cursor: pointer;

  &:disabled {
    opacity: 0.65;
    cursor: default;
  }

  @include md {
    flex-wrap: wrap;
    gap: 10px;
    padding: 16px;
  }
}

.video-source__icon {
  height: 48px;
  width: 48px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  color: var(--color-accent);
  background: var(--color-accent-light);
  border-radius: var(--radius-md);
}

.video-source__content {
  min-width: 0;
  flex: 1 1 180px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  overflow-wrap: anywhere;

  span {
    color: var(--color-muted);
    font-size: 13px;
  }
}

.video-source__action {
  flex-shrink: 0;
  color: var(--color-accent);
  text-decoration: underline;
  text-underline-offset: 3px;
  font-size: 14px;
}

.video-source__metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 7px 16px;
  padding: 0 20px 16px;
  color: var(--color-muted);
  font-size: 13px;

  @include md {
    padding: 0 16px 16px;
  }
}
</style>
