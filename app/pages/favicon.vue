<script setup lang="ts">
import FaviconGenerator from '../features/favicon/components/FaviconGenerator.vue'

useHead({
  title: 'MyMedia — Favicon',
  meta: [{ name: 'description', content: 'Комплект favicon, Apple Touch, maskable, manifest и preview из SVG.' }],
})
</script>

<template>
  <FaviconGenerator />
</template>
