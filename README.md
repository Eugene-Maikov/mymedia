# MyMedia

Локальная веб-мастерская для медиафайлов на Nuxt 4, Vue 3 и TypeScript. Файлы обрабатываются в браузере и не отправляются на сервер.

## Модули

- **Конвертер** (`/`): пакетный JPG/PNG → WebP (качество 0.75), сохранение разрешения и прозрачности, прогресс, автоматическое скачивание ZIP.
- **Favicon** (`/favicon`): SVG-знак и опциональный SVG-логотип для preview; чекбокс использования знака для preview; название сайта для manifest.json может оставаться пустым. Комплект из 12 файлов, ICO, SVG с тёмной темой, Apple Touch, maskable, manifest.json, preview 1200×630. Apple Touch, Google Touch и maskable сохраняют прозрачность и пропорции исходного SVG, без добавления подложки или полей. У многоцветных знаков сохраняются цвета SVG и mask-icon.svg, как в Expert. Для preview фон подбирается отдельно и может быть изменён вручную. SVG должен быть статическим и автономным, текст — в кривых. Для простых одноцветных path добавляется `@media (prefers-color-scheme:dark){path{fill:#fff}}`; сложные одноцветные знаки используют CSS-фильтр, сохраняющий контуры.

## Запуск

```bash
npm ci
npm run dev
```

## Production

```bash
npm run build
npm run preview
```

ZIP упаковывается на клиенте через zip.js. Папка сохранения определяется настройками браузера.

## Архитектура

- `app/pages` — тонкие маршруты Nuxt.
- `app/features/converter` и `app/features/favicon` — независимые модули с компонентами, состоянием и обработкой.
- `app/shared` — общие операции с Canvas, ZIP, очередью, скачиванием и URL.
- `app/components` и `app/assets/scss` — оболочка, базовые стили и токены; стили функций находятся в компонентах.

Обработка файлов локальная. WebP использует нативный OffscreenCanvas в Worker при поддержке браузером; в остальных случаях используется WebAssembly libwebp в Worker, а Canvas на основном потоке остаётся резервным путём для старых браузеров. Две фоновые задачи одновременно (одна для устройств с малым заявленным объёмом памяти/числом ядер); число файлов не ограничено приложением.

## Стили

- `app/assets/scss/variables.scss` — глобальные CSS-токены и Sass-брейкпоинты: sm 640, md 768, lg 1024, xl 1280, xxl 1600 px.
- `mixins.scss` — desktop-first `@include md` (до 767 px) и mobile-first `@include md-min` (от 768 px), аналогично для остальных размеров. Миксины автоматически доступны в SCSS-компонентах.
- `base.scss` — общие стили; `main.scss` — единственная глобальная точка входа. Токены выводятся один раз.
- Локальные стили — `<style lang="scss" scoped>`. Адаптивные свойства располагаются рядом с основными внутри селектора.

```scss
.panel {
  padding: 24px;

  @include md {
    padding: 16px;
  }
}
```

`npm run lint:fix` форматирует Vue-шаблоны, TypeScript и SCSS, включая стили внутри компонентов. `npm run lint` проверяет форматирование без изменения файлов.

## Проверки

```bash
npm ci
npx playwright install chromium webkit
npm run lint
npm run typecheck
npm test
```

Браузерные тесты запускают production-сборку, проверяют Chromium и WebKit, PNG/WebP/ICO/SVG, ZIP, ошибки и навигацию. WebKit не равнозначен тесту всех версий Safari.

## Бенчмарк

```bash
npm run benchmark
BENCH_CHANNEL=chrome BENCH_MODE=main npm run benchmark
```

По умолчанию 20 синтетических JPEG 4000×3000, два прогона с разным порядком 1/2/4, Worker-режим. `BENCH_MODE=main` проверяет Canvas основного потока, `BENCH_ROUNDS`, `BENCH_FILES`, `BENCH_WIDTH`, `BENCH_HEIGHT` позволяют настроить нагрузку, `BENCH_LEVELS=2` — только выбранный уровень, `BENCH_LABEL=verify` — отдельный результат. Результаты в игнорируемой папке `.benchmark/`. Измеряются время до готового ZIP, длинные задачи, задержка таймера и грубая оценка RSS дерева процессов Chromium, не точное потребление Canvas/GPU. Для сопоставимых результатов не запускать другие тяжёлые задачи одновременно.
