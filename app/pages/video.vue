<script setup lang="ts">
import VideoOptimizer from '../features/video/components/VideoOptimizer.vue'

useHead({
  title: 'MyMedia — Video Optimizer',
  meta: [{ name: 'description', content: 'Локальное сжатие видео, MP4, WebM, GIF, удаление звука и создание постера.' }],
})
</script>

<template>
  <VideoOptimizer />
</template>
