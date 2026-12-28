<script setup lang="ts">
const props = defineProps<{ busy: boolean, compact: boolean }>()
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
      accept="image/jpeg,image/png,.jpg,.jpeg,.png"
      multiple
      hidden
      :disabled="busy"
      @change="handleSelection"
    >
    <button class="dropzone__control" type="button" :disabled="busy" @click="input?.click()">
      <span class="dropzone__icon" aria-hidden="true">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 16V4m-5 5 5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
        </svg>
      </span>
      <span class="dropzone__title">{{ busy ? 'Обрабатываем изображения' : dragging ? 'Отпустите файлы' : compact ? 'Добавьте новую партию' : 'Перетащите изображения сюда' }}</span>
      <span v-if="!busy" class="dropzone__action">или выберите файлы</span>
      <span v-if="!compact" class="dropzone__hint">JPG, JPEG и PNG · можно сразу несколько</span>
    </button>
  </div>
</template>
