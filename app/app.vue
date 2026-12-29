<template>
  <NuxtRouteAnnouncer />
  <div
    class="page"
    @dragover.prevent
    @drop.prevent
  >
    <AppHeader />
    <NuxtPage :keepalive="{ max: 3 }" />
  </div>
</template>
