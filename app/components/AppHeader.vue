<script setup lang="ts">
const modules = [
  { to: '/', label: 'Конвертер' },
  { to: '/favicon', label: 'Favicon' },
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

<style scoped>
.site-header { background: var(--color-surface); border-bottom: 1px solid var(--color-border); }
.site-header__inner {
  max-width: 1080px; margin: 0 auto; min-height: 66px; padding: 12px 28px;
  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 16px;
}
.brand { display: inline-flex; align-items: center; gap: 10px; font-size: 19px; font-weight: 750; letter-spacing: -.6px; }
.brand__mark {
  display: grid; place-items: center; width: 32px; height: 32px; border-radius: 9px;
  color: white; background: var(--color-accent); font-size: 19px; letter-spacing: -1px;
}
.privacy { display: inline-flex; gap: 7px; align-items: center; color: var(--color-muted); font-size: 12px; }
.privacy__dot { width: 7px; height: 7px; border-radius: 50%; background: var(--color-accent); flex-shrink: 0; }
.brand { color: var(--color-text); text-decoration: none; justify-self: start; }
.privacy { justify-self: end; }
.site-nav { display: flex; align-items: center; gap: 5px; }
.site-nav__link {
  padding: 9px 13px; border-radius: var(--radius-sm); color: var(--color-muted);
  text-decoration: none; font-size: 14px; font-weight: 600; white-space: nowrap;
}
.site-nav__link:hover { color: var(--color-accent); }
.site-nav__link--active { background: var(--color-accent-light); color: var(--color-accent); }

@media (max-width: 720px) {
  .site-header__inner { padding: 12px 16px; min-height: 60px; }
  .privacy { max-width: 145px; font-size: 11px; }
  .site-header__inner { grid-template-columns: 1fr 1fr; gap: 9px 12px; }
  .site-nav { grid-column: 1 / -1; grid-row: 2; }
  .privacy { grid-column: 2; grid-row: 1; }
}
</style>
