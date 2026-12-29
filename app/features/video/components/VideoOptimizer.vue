<script setup lang="ts">
import VideoFileInput from './VideoFileInput.vue'
import VideoOptions from './VideoOptions.vue'
import VideoResult from './VideoResult.vue'
import { useVideoOptimizer } from '../composables/useVideoOptimizer'

const { file, metadata, output, settings, phase, error, progress, busy, mounted, canProcess, selectFile, selectPreset, process, cancel } = useVideoOptimizer()
const status = computed(() => {
  switch (phase.value) {
    case 'loading': return 'Загрузка видеодвижка…'
    case 'analyzing': return 'Анализ видео…'
    case 'processing': return 'Обработка видео…'
    default: return ''
  }
})
</script>

<template>
  <main class="workspace">
    <PageIntro
      tag="Обработка видео"
      title="Video Optimizer"
    />
    <VideoFileInput
      :file="file"
      :metadata="metadata"
      :disabled="!mounted || busy"
      @select="selectFile"
    />
    <form @submit.prevent="process">
      <VideoOptions
        v-model="settings"
        :metadata="metadata"
        :disabled="!mounted || busy"
        @preset="selectPreset"
      />
      <div
        v-if="file && file.size > 200_000_000"
        class="notice video-warning"
      >
        Большое видео может потребовать много оперативной памяти. Обработка зависит от мощности устройства.
      </div>
      <div
        v-if="busy"
        class="video-progress"
        role="status"
        aria-live="polite"
      >
        <div class="video-progress__label">
          <span>{{ status }}</span>
          <span v-if="phase === 'processing'">{{ progress }}%</span>
        </div>
        <progress
          v-if="phase === 'processing'"
          :value="progress"
          max="100"
        />
        <progress
          v-else
          max="100"
        />
      </div>
      <p
        v-if="error"
        class="notice notice--error video-error"
        role="alert"
      >
        {{ error }}
      </p>
      <div class="video-actions">
        <button
          type="submit"
          class="primary-button"
          :disabled="!canProcess"
        >
          Обработать видео
        </button>
        <button
          v-if="busy"
          class="text-button"
          type="button"
          @click="cancel"
        >
          Отменить
        </button>
        <span>Движок загружается при первом использовании. Файлы не отправляются на сервер.</span>
      </div>
    </form>
    <VideoResult
      v-if="output && file"
      :output="output"
      :source-size="file.size"
    />
    <p class="video-license">
      Движок: <a
        href="https://github.com/ffmpegwasm/ffmpeg.wasm"
        target="_blank"
        rel="noopener noreferrer"
      >FFmpeg.wasm</a>.
      <a
        href="/licenses/ffmpeg.txt"
        target="_blank"
        rel="noopener noreferrer"
      >Лицензии и исходники.</a>
    </p>
  </main>
</template>

<style lang="scss" scoped>
.video-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 16px;

  span {
    color: var(--color-muted);
    font-size: 12px;

    @include md {
      flex-basis: 100%;
    }
  }
}

.video-progress {
  margin-top: 20px;

  progress {
    display: block;
    width: 100%;
    height: 8px;
    border: none;
    border-radius: var(--radius-pill);
    accent-color: var(--color-accent);
  }
}

.video-progress__label {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  color: var(--color-muted);
  font-size: 14px;
  margin-bottom: 7px;
}

.video-warning {
  background: var(--color-warning-light);
  color: var(--color-warning);
  margin: 16px 0 0;
}

.video-error {
  margin: 16px 0 0;
}

.video-license {
  color: var(--color-muted);
  font-size: 11px;
  margin-top: 30px;
}
</style>
