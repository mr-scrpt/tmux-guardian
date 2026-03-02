---
phase: 5
plan: 1
wave: 1
---

# Plan 5.1: Concurrency Stress Test

## Objective
Проверить надежность Event-Driven Save Engine в условиях высоких нагрузок (hook storms). Гарантировать отсутствие гонок (race conditions) и пустых или поврежденных save-файлов при одновременных событиях сохранения.

## Context
- .gsd/SPEC.md
- src/application/save-usecase.ts
- src/infrastructure/atomic-writer.ts
- src/infrastructure/file-lock.ts

## Tasks

<task type="auto">
  <name>Implement Stress Test</name>
  <files>
    src/application/save-usecase.stress.test.ts
  </files>
  <action>
    Создать файл `src/application/save-usecase.stress.test.ts`, который:
    1. Инициализирует `SaveUseCase` с фейковым `resurrectDir` (например, в `/tmp/...`).
    2. Одновременно вызывает `triggerSave()` 50-100 раз через `Promise.all`.
    3. Ожидает завершения debounce (например, 1-2 секунды).
    4. Проверяет, что:
       - Сгенерирован только 1 файл (debouncing работает).
       - Файл содержит данные.
       - Нет оставшихся файлов `.pending` или lock-файлов без процессов.
    (Для тестов можно замокать `TmuxCollector`, чтобы не дергать реальный сервер, либо спавнить микро-сервер tmux на кастомном сокете `tmux -L stress-test`). Лучше замокать `TmuxCollector` в тесте с помощью `bun:test` шпионов/моков.
  </action>
  <verify>
    Запустить `bun test src/application/save-usecase.stress.test.ts`
  </verify>
  <done>
    Стресс-тест успешно проходит без падений и гонок блокировок.
  </done>
</task>
