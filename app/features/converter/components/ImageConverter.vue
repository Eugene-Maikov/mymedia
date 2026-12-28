<script setup lang="ts">
import FileDropzone from './FileDropzone.vue'
import BatchResults from './BatchResults.vue'
import { useWebpBatch } from '../composables/useWebpBatch'

const { view, processFiles, packSuccessfulFiles } = useWebpBatch()
const mounted = ref(false)
onMounted(() => {
  mounted.value = true
})
</script>

<template>
  <main class="workspace">
    <PageIntro
      tag="Конвертация изображений"
      title="JPG и PNG в WebP"
      description="Меньше вес, то же разрешение. Просто добавьте файлы, ZIP с готовыми изображениями скачается автоматически."
    />
    <FileDropzone
      :busy="!mounted || view.busy"
      :compact="view.items.length > 0"
      @files="processFiles"
    />
    <BatchResults
      :batch="view"
      @retry="packSuccessfulFiles"
    />
  </main>
</template>
