<script setup lang="ts">
import { convertToWebp } from './utils/convert-to-webp'

interface ConversionResult {
  name: string
  originalSize: number
  outputSize: number
  width: number
  height: number
  savings: number
  durationMs: number
  url: string
}

const processing = ref(false)
const error = ref('')
const result = ref<ConversionResult | null>(null)
let disposed = false

function resetResult() {
  if (result.value) URL.revokeObjectURL(result.value.url)
  result.value = null
}

async function handleFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || processing.value) return

  resetResult()
  error.value = ''
  processing.value = true

  try {
    const startedAt = performance.now()
    const converted = await convertToWebp(file)
    const durationMs = performance.now() - startedAt

    if (disposed) return

    result.value = {
      name: `${file.name.replace(/\.[^.]+$/, '')}.webp`,
      originalSize: file.size,
      outputSize: converted.blob.size,
      width: converted.width,
      height: converted.height,
      savings: (1 - converted.blob.size / file.size) * 100,
      durationMs,
      url: URL.createObjectURL(converted.blob),
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Ошибка обработки изображения.'
  } finally {
    processing.value = false
  }
}

onBeforeUnmount(() => {
  disposed = true
  resetResult()
})
</script>

<template>
  <NuxtRouteAnnouncer />
  <main>
    <h1>MyMedia</h1>
    <p>Технический прототип: JPG / PNG → WebP</p>
    <label>
      Выберите изображение
      <input type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" :disabled="processing" @change="handleFile">
    </label>
    <p v-if="processing" role="status">Обработка...</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <section v-if="result" aria-label="Результат">
      <p>{{ result.name }}</p>
      <p>Разрешение: {{ result.width }} × {{ result.height }}</p>
      <p>До: {{ result.originalSize }} Б · После: {{ result.outputSize }} Б</p>
      <p>{{ result.savings >= 0 ? 'Экономия' : 'Увеличение' }}: {{ Math.abs(result.savings).toFixed(1) }}%</p>
      <p>Время: {{ result.durationMs.toFixed(0) }} мс</p>
      <a :href="result.url" :download="result.name">Скачать WebP</a>
    </section>
  </main>
</template>
