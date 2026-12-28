<script setup lang="ts">
import ImageConverter from '../features/converter/components/ImageConverter.vue'

useHead({
  title: 'MyMedia — конвертер изображений',
  meta: [{ name: 'description', content: 'Локальная конвертация JPG и PNG в WebP с автоматическим скачиванием ZIP.' }],
})
</script>

<template>
  <ImageConverter />
</template>
