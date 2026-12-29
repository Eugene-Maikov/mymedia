<script setup lang="ts">
const modules = [
  { to: '/', label: 'Конвертер' },
  { to: '/resize', label: 'Resize' },
  { to: '/favicon', label: 'Favicon' },
  { to: '/video', label: 'Видео' },
] as const
</script>

<template>
  <header class="site-header">
    <div class="site-header__inner">
      <NuxtLink
        to="/"
        class="brand"
      >
        <span
          class="brand__mark"
          aria-hidden="true"
        >M</span>
        MyMedia
      </NuxtLink>
      <nav
        class="site-nav"
        aria-label="Модули MyMedia"
      >
        <NuxtLink
          v-for="module in modules"
          :key="module.to"
          :to="module.to"
          class="site-nav__link"
          exact-active-class="site-nav__link--active"
        >
          {{ module.label }}
        </NuxtLink>
      </nav>
      <span class="privacy"><span class="privacy__dot" />Файлы остаются на устройстве</span>
    </div>
  </header>
</template>

<style lang="scss" scoped>
.site-header {
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
}

.site-header__inner {
  max-width: var(--container-width);
  margin: 0 auto;
  min-height: 66px;
  padding: 12px var(--container-padding);
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 16px;

  @include md {
    padding: 12px var(--container-padding-mobile);
    min-height: 60px;
    grid-template-columns: 1fr 1fr;
    gap: 9px 12px;
  }
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 19px;
  font-weight: 750;
  letter-spacing: -0.6px;
  color: var(--color-text);
  text-decoration: none;
  justify-self: start;
}

.brand__mark {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  color: var(--color-inverse);
  background: var(--color-accent);
  font-size: 19px;
  letter-spacing: -1px;
}

.privacy {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  color: var(--color-muted);
  font-size: 12px;
  justify-self: end;

  @include md {
    max-width: 145px;
    font-size: 11px;
    grid-column: 2;
    grid-row: 1;
  }
}

.privacy__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--color-accent);
  flex-shrink: 0;
}

.site-nav {
  display: flex;
  align-items: center;
  gap: 5px;

  @include md {
    grid-column: 1 / -1;
    grid-row: 2;
    flex-wrap: wrap;
    gap: 3px;
  }
}

.site-nav__link {
  padding: 9px 13px;
  border-radius: var(--radius-sm);
  color: var(--color-muted);
  text-decoration: none;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;

  @include sm {
    padding: 8px 10px;
    font-size: 13px;
  }
}

.site-nav__link:hover {
  color: var(--color-accent);
}

.site-nav__link--active {
  background: var(--color-accent-light);
  color: var(--color-accent);
}
</style>
