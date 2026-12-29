<template>
  <NuxtRouteAnnouncer />
  <div
    class="page"
    @dragover.prevent
    @drop.prevent
  >
    <AppHeader />
    <NuxtPage :keepalive="{ max: 4 }" />
  </div>
</template>
