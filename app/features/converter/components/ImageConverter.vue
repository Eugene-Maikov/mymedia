<script setup lang="ts">
import FileDropzone from '../../../shared/components/FileDropzone.vue'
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
