<script setup lang="ts">
import { createArchive } from '../utils/create-archive'
import { generateFavicons, renderPreview } from '../utils/generate-favicons'
import type { FaviconPackage } from '../utils/generate-favicons'
import { formatFileSize } from '../utils/format-file-size'

const iconFile = shallowRef<File | null>(null)
const previewFile = shallowRef<File | null>(null)
const useIconForPreview = ref(true)
const dealerName = ref('')
const busy = ref(false)
const error = ref('')
const result = shallowRef<FaviconPackage | null>(null)
const archive = shallowRef<{ size: number, url: string } | null>(null)
const assets = ref<{ name: string, url: string, size: number }[]>([])
const manifest = ref('')
const previewAsset = computed(() => assets.value.find(asset => asset.name === 'preview.png'))
const iconAssets = computed(() => assets.value.filter(asset => asset.name !== 'preview.png' && asset.name !== 'manifest.json'))
const canGenerate = computed(() => !!iconFile.value && (useIconForPreview.value || !!previewFile.value) && !busy.value)
let disposed = false

function revokeOutput() {
  if (archive.value) URL.revokeObjectURL(archive.value.url)
  for (const asset of assets.value) URL.revokeObjectURL(asset.url)
  archive.value = null
  assets.value = []
  manifest.value = ''
  result.value = null
}

function choose(event: Event, type: 'icon' | 'preview') {
  const file = (event.target as HTMLInputElement).files?.[0] ?? null
  if (type === 'icon') iconFile.value = file
  else previewFile.value = file
}

watch([iconFile, previewFile, useIconForPreview, dealerName], () => {
  revokeOutput()
  error.value = ''
})

async function publish(value: FaviconPackage) {
  const blob = await createArchive(value.entries)
  const manifestBlob = value.entries.find(entry => entry.name === 'manifest.json')?.blob
  const text = await manifestBlob?.text() ?? ''
  if (disposed) return
  revokeOutput()
  result.value = value
  archive.value = { size: blob.size, url: URL.createObjectURL(blob) }
  assets.value = value.entries.map(entry => ({
    name: entry.name,
    size: entry.blob.size,
    url: URL.createObjectURL(entry.blob),
  }))
  manifest.value = text
}

async function generate() {
  if (!canGenerate.value || !iconFile.value) return
  busy.value = true
  error.value = ''
  revokeOutput()

  try {
    const value = await generateFavicons(iconFile.value, useIconForPreview.value ? null : previewFile.value, dealerName.value)
    await publish(value)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Не удалось создать комплект.'
  } finally {
    busy.value = false
  }
}

async function switchPreviewBackground() {
  if (!result.value || busy.value) return
  busy.value = true
  error.value = ''
  const current = result.value
  try {
    const previewBackground = current.previewBackground === '#ffffff' ? '#000000' : '#ffffff'
    const blob = await renderPreview(current.cover, previewBackground)
    const entries = current.entries.map(entry => entry.name === 'preview.png' ? { ...entry, blob } : entry)
    await publish({ ...current, entries, previewBackground })
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Не удалось изменить фон.'
  } finally {
    busy.value = false
  }
}

onBeforeUnmount(() => {
  disposed = true
  revokeOutput()
})

useHead({ title: 'MyMedia — Favicon', meta: [{ name: 'description', content: 'Комплект favicon, Apple Touch, maskable, manifest и preview из SVG.' }] })
</script>

<template>
  <main class="workspace">
    <section class="intro">
      <div class="intro__tag">Генерация фавиконок</div>
      <h1>Favicon</h1>
      <p>Загрузите SVG-знак и получите комплект иконок, манифест и изображение для соцсетей. Всё локально.</p>
    </section>

    <form class="favicon-form" @submit.prevent="generate">
      <label class="favicon-field">
        <span class="favicon-field__label">Фавикон <span class="negative">*</span></span>
        <span class="favicon-field__hint">SVG-знак, желательно квадратный. Прозрачный фон предпочтителен для маски.</span>
        <input type="file" accept=".svg,image/svg+xml" required :disabled="busy" @change="choose($event, 'icon')">
      </label>

      <div class="favicon-field">
        <label for="preview-logo" class="favicon-field__label">Логотип для preview</label>
        <label class="favicon-checkbox">
          <input v-model="useIconForPreview" type="checkbox" :disabled="busy">
          Использовать фавикон для preview
        </label>
        <span class="favicon-field__hint">Отдельный SVG-логотип, если нужен полный знак с надписью.</span>
        <input id="preview-logo" type="file" accept=".svg,image/svg+xml" :disabled="busy || useIconForPreview" :required="!useIconForPreview" @change="choose($event, 'preview')">
      </div>

      <label class="favicon-field">
        <span class="favicon-field__label">Название автосалона <span class="favicon-field__optional">необязательно</span></span>
        <span class="favicon-field__hint">Поле name в manifest.json. Можно оставить пустым.</span>
        <input v-model="dealerName" type="text" placeholder="Например, Авто Сфера" :disabled="busy">
      </label>

      <button type="submit" class="primary-button" :disabled="!canGenerate">{{ busy ? 'Подготовка…' : 'Сгенерировать комплект' }}</button>
      <p v-if="error" class="notice notice--error" role="alert">{{ error }}</p>
    </form>

    <section v-if="result && archive" class="results" aria-label="Комплект фавиконок">
      <div class="results__heading">
        <div>
          <h2>Комплект готов</h2>
          <p>{{ assets.length }} файлов · {{ formatFileSize(archive.size) }}</p>
        </div>
        <a class="primary-button" :href="archive.url" download="favicons.zip">Скачать ZIP</a>
      </div>

      <p v-if="result.maskWarning" class="notice notice--mask">{{ result.maskWarning }}</p>

      <ul class="favicon-files" aria-label="Файлы комплекта">
        <li v-if="previewAsset" class="favicon-file">
          <div class="favicon-file__thumb favicon-file__thumb--preview">
            <img :src="previewAsset.url" alt="Preview 1200 × 630">
          </div>
          <div class="favicon-file__info">
            <a :href="previewAsset.url" download="preview.png">preview.png</a>
            <span>1200 × 630 · {{ formatFileSize(previewAsset.size) }} · {{ result.previewBackground === '#ffffff' ? 'белый фон' : 'чёрный фон' }}</span>
          </div>
          <button type="button" class="text-button favicon-file__action" :disabled="busy" @click="switchPreviewBackground">Сменить фон</button>
        </li>
        <li v-for="asset in iconAssets" :key="asset.name" class="favicon-file">
          <div class="favicon-file__thumb">
            <img :src="asset.url" :alt="asset.name">
          </div>
          <div class="favicon-file__info">
            <a :href="asset.url" :download="asset.name">{{ asset.name }}</a>
          </div>
          <span class="favicon-file__size">{{ formatFileSize(asset.size) }}</span>
        </li>
      </ul>

      <details class="favicon-manifest">
        <summary>manifest.json</summary>
        <pre>{{ manifest }}</pre>
      </details>
    </section>
  </main>
</template>
