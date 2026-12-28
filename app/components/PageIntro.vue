<script setup lang="ts">
defineProps<{ tag: string, title: string, description: string }>()
</script>

<template>
  <section class="intro">
    <div class="intro__tag">
      {{ tag }}
    </div>
    <h1>{{ title }}</h1>
    <p>{{ description }}</p>
  </section>
</template>

<style lang="scss" scoped>
.intro {
  margin-bottom: 28px;

  @include md {
    margin-bottom: 22px;
  }
}

.intro__tag {
  color: var(--color-accent);
  font-weight: 650;
  font-size: 13px;
  margin-bottom: 9px;
}

.intro h1 {
  margin: 0 0 12px;
  font-size: clamp(32px, 5vw, 44px);
  letter-spacing: -1.9px;
  line-height: 1.1;
}

.intro p {
  max-width: 600px;
  margin: 0;
  color: var(--color-muted);
  line-height: 1.55;
  font-size: 15px;
}
</style>
