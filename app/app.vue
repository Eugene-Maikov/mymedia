<template>
  <NuxtRouteAnnouncer />
  <div class="page" @dragover.prevent @drop.prevent>
    <header class="site-header">
      <div class="site-header__inner">
        <NuxtLink to="/" class="brand">
          <span class="brand__mark" aria-hidden="true">M</span>
          MyMedia
        </NuxtLink>
        <nav class="site-nav" aria-label="Модули MyMedia">
          <NuxtLink to="/" class="site-nav__link" exact-active-class="site-nav__link--active">Конвертер</NuxtLink>
          <NuxtLink to="/favicon" class="site-nav__link" exact-active-class="site-nav__link--active">Favicon</NuxtLink>
        </nav>
        <span class="privacy"><span class="privacy__dot" />Файлы остаются на устройстве</span>
      </div>
    </header>
    <NuxtPage keepalive />
  </div>
</template>

<style src="./assets/css/main.css"></style>
