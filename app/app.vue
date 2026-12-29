<template>
  <NuxtRouteAnnouncer />
  <div
    class="page"
    @dragover.prevent
    @drop.prevent
  >
    <PageScrollProgress />
    <AppHeader />
    <NuxtPage :keepalive="{ max: 4 }" />
  </div>
</template>
