<script setup lang="ts">
import ImageResizer from '../features/resize/components/ImageResizer.vue'

useHead({
  title: 'MyMedia — Resize',
  meta: [{ name: 'description', content: 'Пакетное уменьшение размеров изображений с сохранением формата и пропорций.' }],
})
</script>

<template>
  <ImageResizer />
</template>
