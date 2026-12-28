<script setup lang="ts">
defineProps<{ busy: boolean, disabled: boolean, canGenerate: boolean, error: string }>()
const useIconForPreview = defineModel<boolean>('useIconForPreview', { required: true })
const dealerName = defineModel<string>('dealerName', { required: true })
const emit = defineEmits<{ icon: [file: File | null], preview: [file: File | null], generate: [] }>()

function selectedFile(event: Event) {
  return (event.target as HTMLInputElement).files?.[0] ?? null
}
</script>

<template>
  <form
    class="favicon-form"
    @submit.prevent="emit('generate')"
  >
    <label class="favicon-field">
      <span class="favicon-field__label">Фавикон <span class="negative">*</span></span>
      <span class="favicon-field__hint">SVG-знак, желательно квадратный. Прозрачный фон предпочтителен для маски.</span>
      <input
        type="file"
        accept=".svg,image/svg+xml"
        required
        :disabled="disabled"
        @change="emit('icon', selectedFile($event))"
      >
    </label>

    <div class="favicon-field">
      <label
        for="preview-logo"
        class="favicon-field__label"
      >Логотип для preview</label>
      <label class="favicon-checkbox">
        <input
          v-model="useIconForPreview"
          type="checkbox"
          :disabled="disabled"
        >
        Использовать фавикон для preview
      </label>
      <span class="favicon-field__hint">Отдельный SVG-логотип, если нужен полный знак с надписью.</span>
      <input
        id="preview-logo"
        type="file"
        accept=".svg,image/svg+xml"
        :disabled="disabled || useIconForPreview"
        :required="!useIconForPreview"
        @change="emit('preview', selectedFile($event))"
      >
    </div>

    <label class="favicon-field">
      <span class="favicon-field__label">Название автосалона <span class="favicon-field__optional">необязательно</span></span>
      <span class="favicon-field__hint">Поле name в manifest.json. Можно оставить пустым.</span>
      <input
        v-model="dealerName"
        type="text"
        placeholder="Например, Авто Сфера"
        :disabled="disabled"
      >
    </label>

    <button
      type="submit"
      class="primary-button"
      :disabled="!canGenerate"
    >
      {{ busy ? 'Подготовка…' : 'Сгенерировать комплект' }}
    </button>
    <p
      v-if="error"
      class="notice notice--error"
      role="alert"
    >
      {{ error }}
    </p>
  </form>
</template>

<style lang="scss" scoped>
.favicon-form {
  max-width: 680px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 22px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);

  @include md {
    padding: 16px;
    gap: 18px;
  }
}

.favicon-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.favicon-field__label {
  font-size: 15px;
  font-weight: 650;
}

.favicon-field__optional {
  color: var(--color-muted);
  font-size: 12px;
  font-weight: 400;
  margin-left: 5px;
}

.favicon-field__hint {
  color: var(--color-muted);
  font-size: 13px;
  line-height: 1.4;
}

.favicon-field input[type='file'],
.favicon-field input[type='text'] {
  width: 100%;
  min-width: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: 10px 12px;
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 14px;
}

.favicon-field input:disabled {
  opacity: 0.55;
}

.favicon-field input[type='file']::file-selector-button {
  margin-right: 10px;
  border: 0;
  padding: 8px 11px;
  border-radius: var(--radius-xs);
  background: var(--color-accent-light);
  color: var(--color-accent);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.favicon-checkbox {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  cursor: pointer;
}

.favicon-checkbox input {
  width: 17px;
  height: 17px;
  accent-color: var(--color-accent);
  margin: 0;
}

.favicon-form .notice {
  margin: 0;
}
</style>
