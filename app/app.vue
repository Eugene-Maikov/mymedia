<script setup lang="ts">
import { convertToWebp } from './utils/convert-to-webp'

const processing = ref(false)
const error = ref('')
const result = ref<{
  name: string
  originalSize: number
  outputSize: number
  width: number
  height: number
  url: string
} | null>(null)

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
    const converted = await convertToWebp(file)
    result.value = {
      name: `${file.name.replace(/\.[^.]+$/, '')}.webp`,
      originalSize: file.size,
      outputSize: converted.blob.size,
      width: converted.width,
      height: converted.height,
      url: URL.createObjectURL(converted.blob),
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Ошибка обработки изображения.'
  } finally {
    processing.value = false
  }
}

const savings = computed(() => {
  if (!result.value) return 0
  return (1 - result.value.outputSize / result.value.originalSize) * 100
})

onBeforeUnmount(resetResult)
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
      <p>{{ savings >= 0 ? 'Экономия' : 'Увеличение' }}: {{ Math.abs(savings).toFixed(1) }}%</p>
      <a :href="result.url" :download="result.name">Скачать WebP</a>
    </section>
  </main>
</template>
