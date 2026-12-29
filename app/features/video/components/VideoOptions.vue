<script setup lang="ts">
import type { VideoMetadata, VideoPreset, VideoSettings } from '../types'
import { isVideoTranscode, VIDEO_PRESETS } from '../lib/presets'

const { metadata, disabled } = defineProps<{ metadata: VideoMetadata | null, disabled: boolean }>()
const settings = defineModel<VideoSettings>({ required: true })
const emit = defineEmits<{ preset: [preset: VideoPreset] }>()
const transcode = computed(() => isVideoTranscode(settings.value.preset))
const isGif = computed(() => settings.value.preset === 'gif')
const isPoster = computed(() => settings.value.preset === 'poster')
</script>

<template>
  <fieldset
    class="video-options"
    :disabled="disabled"
  >
    <legend class="video-options__heading">
      Сценарий
    </legend>
    <div class="presets">
      <button
        v-for="preset in VIDEO_PRESETS"
        :key="preset.id"
        type="button"
        class="presets__item"
        :class="{ 'presets__item--active': settings.preset === preset.id }"
        :aria-pressed="settings.preset === preset.id"
        @click="emit('preset', preset.id)"
      >
        <strong>{{ preset.title }}</strong>
        <span>{{ preset.description }}</span>
      </button>
    </div>

    <div
      v-if="transcode || isGif || isPoster"
      class="video-options__panel"
    >
      <h2>Настройки</h2>
      <div class="video-options__grid">
        <label
          v-if="transcode"
          class="video-field"
        >
          <span>Формат</span>
          <select v-model="settings.format">
            <option value="mp4">MP4 (H.264)</option>
            <option value="webm">WebM (VP9)</option>
          </select>
        </label>
        <label
          v-if="transcode"
          class="video-field"
        >
          <span>Качество</span>
          <select v-model="settings.quality">
            <option value="high">Высокое</option>
            <option value="balanced">Баланс размера и качества</option>
            <option value="small">Минимальный вес</option>
          </select>
        </label>
        <label class="video-field">
          <span>Размер по длинной стороне</span>
          <select v-model.number="settings.maxSide">
            <option :value="0">Исходный</option>
            <option :value="1920">До 1920 px</option>
            <option :value="1280">До 1280 px</option>
            <option :value="854">До 854 px</option>
            <option :value="640">До 640 px</option>
            <option :value="480">До 480 px</option>
            <option :value="320">До 320 px</option>
          </select>
        </label>
        <label
          v-if="transcode"
          class="video-field"
        >
          <span>Кадры в секунду</span>
          <select v-model.number="settings.maxFps">
            <option :value="0">Исходные</option>
            <option :value="30">До 30 FPS</option>
            <option :value="24">До 24 FPS</option>
            <option :value="15">До 15 FPS</option>
          </select>
        </label>
        <label
          v-if="isGif || isPoster"
          class="video-field"
        >
          <span>{{ isPoster ? 'Кадр на секунде' : 'Начало, сек' }}</span>
          <input
            v-model.number="settings.start"
            type="number"
            min="0"
            :max="metadata ? Math.max(0, metadata.duration - 0.05) : undefined"
            step="any"
            required
          >
        </label>
        <label
          v-if="isGif"
          class="video-field"
        >
          <span>Длительность, сек</span>
          <input
            v-model.number="settings.duration"
            type="number"
            min="0.05"
            :max="metadata ? Math.max(0.05, metadata.duration - settings.start) : undefined"
            step="any"
            required
          >
        </label>
        <label
          v-if="isGif"
          class="video-field"
        >
          <span>Частота GIF</span>
          <select v-model.number="settings.gifFps">
            <option :value="8">8 FPS</option>
            <option :value="10">10 FPS</option>
            <option :value="12">12 FPS</option>
            <option :value="15">15 FPS</option>
          </select>
        </label>
      </div>
      <label
        v-if="transcode"
        class="video-options__checkbox"
      >
        <input
          v-model="settings.mute"
          type="checkbox"
        >
        Убрать звук
      </label>
      <p class="video-options__hint">
        {{ isGif ? 'GIF может весить больше исходного видео. Для сайта обычно выгоднее MP4 или WebM.' : isPoster ? 'Один кадр сохраняется в WebP с качеством 85.' : 'Пропорции сохраняются, маленькие видео не увеличиваются.' }}
      </p>
    </div>

    <p
      v-else
      class="notice video-options__mute"
    >
      Видеодорожка копируется без потери качества, звуковые дорожки удаляются. По возможности сохраняется исходный контейнер.
    </p>
  </fieldset>
</template>

<style lang="scss" scoped>
.video-options {
  padding: 0;
  margin: 28px 0 0;
  border: 0;
  min-width: 0;
}

.video-options__heading,
.video-options__panel h2 {
  padding: 0;
  margin: 0 0 14px;
  font-weight: 700;
  font-size: 20px;
}

.presets {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;

  @include md {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
}

.presets__item {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  min-width: 0;
  text-align: left;
  color: var(--color-text);
  cursor: pointer;

  strong {
    font-size: 14px;
  }

  span {
    font-size: 12px;
    line-height: 1.4;
    color: var(--color-muted);
  }

  &:not(:disabled):hover {
    border-color: var(--color-accent);
  }

  @include md {
    padding: 11px;
  }
}

.presets__item--active {
  background: var(--color-accent-light);
  border-color: var(--color-accent);
}

.video-options__panel {
  margin-top: 20px;
  padding: 20px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);

  @include md {
    padding: 16px;
  }
}

.video-options__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 15px;

  @include md {
    grid-template-columns: 1fr;
  }
}

.video-field {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
  font-size: 14px;

  span {
    font-weight: 600;
  }

  select,
  input {
    width: 100%;
    min-width: 0;
    min-height: 42px;
    padding: 9px 10px;
    font: inherit;
    color: var(--color-text);
    border: 1px solid var(--color-border);
    background: var(--color-bg);
    border-radius: var(--radius-sm);
  }
}

.video-options__checkbox {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  font-size: 14px;

  input {
    width: 17px;
    height: 17px;
    margin: 0;
    accent-color: var(--color-accent);
  }
}

.video-options__hint {
  margin: 14px 0 0;
  font-size: 13px;
  color: var(--color-muted);
  line-height: 1.5;
}

.video-options__mute {
  margin-top: 16px;
  background: var(--color-accent-light);
  color: var(--color-accent);
}
</style>
