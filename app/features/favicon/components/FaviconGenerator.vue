<script setup lang="ts">
import FaviconForm from './FaviconForm.vue'
import FaviconResults from './FaviconResults.vue'
import { useFaviconGenerator } from '../composables/useFaviconGenerator'

const {
  iconFile, previewFile, useIconForPreview, dealerName,
  busy, disabled, canGenerate, error, output, generate, switchPreviewBackground,
} = useFaviconGenerator()
</script>

<template>
  <main class="workspace">
    <PageIntro
      tag="Генерация фавиконок"
      title="Favicon"
      description="Загрузите SVG-знак и получите комплект иконок, манифест и изображение для соцсетей. Всё локально."
    />
    <FaviconForm
      v-model:use-icon-for-preview="useIconForPreview"
      v-model:dealer-name="dealerName"
      :busy="busy"
      :disabled="disabled"
      :can-generate="canGenerate"
      :error="error"
      @icon="iconFile = $event"
      @preview="previewFile = $event"
      @generate="generate"
    />
    <FaviconResults
      v-if="output"
      :output="output"
      :busy="busy"
      @switch-background="switchPreviewBackground"
    />
  </main>
</template>
