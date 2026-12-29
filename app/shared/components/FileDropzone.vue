<script setup lang="ts">
const props = withDefaults(defineProps<{ busy: boolean, compact: boolean, accept?: string, hint?: string }>(), {
  accept: 'image/jpeg,image/png,.jpg,.jpeg,.png',
  hint: 'JPG, JPEG и PNG · можно сразу несколько',
})
const emit = defineEmits<{ files: [files: File[]] }>()
const input = ref<HTMLInputElement | null>(null)
const dragDepth = ref(0)
const dragging = computed(() => dragDepth.value > 0 && !props.busy)

function handleSelection(event: Event) {
  const target = event.target as HTMLInputElement
  const files = Array.from(target.files ?? [])
  target.value = ''
  if (!props.busy && files.length) emit('files', files)
}

function onDragEnter(event: DragEvent) {
  if (event.dataTransfer?.types.includes('Files')) dragDepth.value++
}

function onDragLeave() {
  dragDepth.value = Math.max(0, dragDepth.value - 1)
}

function onDragOver(event: DragEvent) {
  if (event.dataTransfer) event.dataTransfer.dropEffect = props.busy ? 'none' : 'copy'
}

function onDrop(event: DragEvent) {
  dragDepth.value = 0
  const files = Array.from(event.dataTransfer?.files ?? [])
  if (!props.busy && files.length) emit('files', files)
}
</script>

<template>
  <div
    class="dropzone"
    :class="{ 'dropzone--dragging': dragging, 'dropzone--busy': busy, 'dropzone--compact': compact }"
    @dragenter.prevent="onDragEnter"
    @dragleave.prevent="onDragLeave"
    @dragover.prevent="onDragOver"
    @drop.prevent="onDrop"
  >
    <input
      ref="input"
      type="file"
      :accept="accept"
      multiple
      hidden
      :disabled="busy"
      @change="handleSelection"
    >
    <button
      class="dropzone__control"
      type="button"
      :disabled="busy"
      @click="input?.click()"
    >
      <span
        class="dropzone__icon"
        aria-hidden="true"
      >
        <svg
          width="30"
          height="30"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M12 16V4m-5 5 5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
        </svg>
      </span>
      <span class="dropzone__title">{{ busy ? 'Обрабатываем изображения' : dragging ? 'Отпустите файлы' : compact ? 'Добавьте новую партию' : 'Перетащите изображения сюда' }}</span>
      <span
        v-if="!busy"
        class="dropzone__action"
      >или выберите файлы</span>
      <span
        v-if="!compact"
        class="dropzone__hint"
      >{{ hint }}</span>
    </button>
  </div>
</template>

<style lang="scss" scoped>
.dropzone {
  background: var(--color-surface);
  border: 1.5px dashed #b4c5b9;
  border-radius: var(--radius-lg);
  transition:
    background 0.16s,
    border-color 0.16s;
}

.dropzone:not(.dropzone--busy):hover,
.dropzone--dragging {
  border-color: var(--color-accent);
  background: var(--color-accent-light);
}

.dropzone--busy {
  opacity: 0.68;
}

.dropzone__control {
  border: 0;
  background: transparent;
  width: 100%;
  min-height: 230px;
  color: var(--color-text);
  border-radius: inherit;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 9px;
  padding: 30px 20px;
  cursor: pointer;
  text-align: center;

  @include md {
    min-height: 205px;
  }
}

.dropzone__icon {
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  background: var(--color-accent-light);
  color: var(--color-accent);
  border-radius: var(--radius-md);
  margin-bottom: 7px;
}

.dropzone__title {
  font-weight: 650;
  font-size: 18px;
}

.dropzone__action {
  color: var(--color-accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.dropzone__hint {
  color: var(--color-muted);
  font-size: 13px;
  margin-top: 4px;
}

.dropzone--compact .dropzone__control {
  min-height: 125px;
  padding: 16px 20px;
  gap: 5px;
}

.dropzone--compact .dropzone__icon {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-sm);
  margin-bottom: 2px;
}

.dropzone--compact .dropzone__icon svg {
  width: 22px;
  height: 22px;
}

.dropzone--compact .dropzone__title {
  font-size: 16px;
}

.dropzone--compact .dropzone__action {
  font-size: 14px;
}
</style>
