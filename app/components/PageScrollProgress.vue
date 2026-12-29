<script setup lang="ts">
const progress = ref(0)
const ready = ref(false)
let resizeObserver: ResizeObserver | undefined

function updateProgress() {
  const page = document.scrollingElement
  const scrollRange = page ? page.scrollHeight - page.clientHeight : 0

  progress.value = scrollRange > 0 && page
    ? Math.min(1, Math.max(0, page.scrollTop / scrollRange))
    : 0
}

onMounted(() => {
  updateProgress()
  window.addEventListener('scroll', updateProgress, { passive: true })
  window.addEventListener('resize', updateProgress)
  resizeObserver = new ResizeObserver(updateProgress)
  resizeObserver.observe(document.body)
  ready.value = true
})

onUnmounted(() => {
  window.removeEventListener('scroll', updateProgress)
  window.removeEventListener('resize', updateProgress)
  resizeObserver?.disconnect()
})
</script>

<template>
  <div
    class="page-scroll-progress"
    :class="{ 'page-scroll-progress--ready': ready }"
    :style="{ transform: `scaleY(${progress})` }"
    aria-hidden="true"
  />
</template>

<style lang="scss" scoped>
.page-scroll-progress {
  display: none;
}

@supports selector(html:has(.page-scroll-progress)) {
  @include desktop-scroll {
    .page-scroll-progress--ready {
      display: block;
      position: fixed;
      inset: 0 0 0 auto;
      z-index: 101;
      width: var(--scroll-progress-width);
      background: var(--color-accent);
      pointer-events: none;
      transform-origin: top;
      transition: transform 0.3s;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .page-scroll-progress--ready {
    transition: none;
  }
}
</style>
