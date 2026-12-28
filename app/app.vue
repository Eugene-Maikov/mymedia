<script setup lang="ts">
const { items, processing, archiving, archive, archiveError, durationMs, doneCount, errorCount, finishedCount, processFiles, packSuccessfulFiles } = useImageBatch()

function handleFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  void processFiles(files)
}

const statusLabels = {
  pending: 'Ожидает',
  processing: 'Обработка',
  done: 'Готово',
  error: 'Ошибка',
}
</script>

<template>
  <NuxtRouteAnnouncer />
  <main>
    <h1>MyMedia</h1>
    <p>Технический прототип: JPG / PNG → WebP</p>
    <label>
      Выберите изображения
      <input
        type="file"
        accept="image/jpeg,image/png,.jpg,.jpeg,.png"
        multiple
        :disabled="processing || archiving"
        @change="handleFiles"
      >
    </label>

    <section v-if="items.length" aria-label="Результаты">
      <p role="status">
        Обработано: {{ finishedCount }} из {{ items.length }}.
        Успешно: {{ doneCount }}. Ошибок: {{ errorCount }}.
      </p>
      <progress :value="finishedCount" :max="items.length" aria-label="Прогресс обработки" />
      <p v-if="archiving" role="status">Упаковка в ZIP...</p>
      <p v-if="!processing && !archiving">Время партии: {{ (durationMs / 1000).toFixed(2) }} с</p>
      <p v-if="archive">
        Архив готов: {{ archive.name }} ({{ archive.size }} Б).
        <a :href="archive.url" :download="archive.name">Скачать ZIP повторно</a>
      </p>
      <p v-if="archive && errorCount">В архиве только успешно обработанные файлы.</p>
      <p v-if="archiveError" role="alert">
        {{ archiveError }}
        <button v-if="!archive" type="button" @click="packSuccessfulFiles">Повторить упаковку</button>
      </p>
      <p v-if="!processing && !archiving && !doneCount">Нет готовых файлов для ZIP.</p>

      <table>
        <thead>
          <tr>
            <th>Исходный файл</th>
            <th>До</th>
            <th>После</th>
            <th>Изменение веса</th>
            <th>Статус</th>
            <th>Результат</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td>{{ item.sourceName }}</td>
            <td>{{ item.originalSize }} Б</td>
            <td>{{ item.result ? `${item.result.outputSize} Б` : '—' }}</td>
            <td v-if="item.result">
              {{ item.result.savings >= 0 ? '−' : '+' }}{{ Math.abs(item.result.savings).toFixed(1) }}%
            </td>
            <td v-else>—</td>
            <td>{{ statusLabels[item.status] }}<template v-if="item.error">: {{ item.error }}</template></td>
            <td>
              <span v-if="item.result">{{ item.outputName }}</span>
              <span v-else>—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </main>
</template>
