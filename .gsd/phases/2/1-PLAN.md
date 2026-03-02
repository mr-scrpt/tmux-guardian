---
phase: 2
plan: 1
wave: 1
---

# Plan 2.1: Event-Driven Save Engine (Application & CLI)

## Objective
Реализовать ядро event-driven сохранений: `SaveUseCase` для оркестрации сохранения и `save-hook.ts` для интеграции с tmux events. Ключевая задача — надежный file-based debounce короткоживущих процессов (hook storm protection).

## Context
- .gsd/SPEC.md
- [implementation_plan.md](file:///home/mr/.gemini/antigravity/brain/a8960993-3d4f-43d8-9177-5e41a43eb964/implementation_plan.md)
- src/infrastructure/file-lock.ts
- src/infrastructure/atomic-writer.ts
- src/infrastructure/tmux-collector.ts

## Tasks

<task type="auto">
  <name>Implement SaveUseCase with pending-flag debounce</name>
  <files>
    src/application/save-usecase.ts
  </files>
  <action>
    **Механизм защиты от Hook Storm (Multiple rapid short-lived hooks):**
    Используем file-based flag (`/tmp/tmux-guardian-save.pending`) и blocking flock.
    
    1. `SaveUseCase.triggerSave()`:
       - Создает/обновляет файл `.pending` (типа `touch`).
       - Пытается взять неблокирующий lock `save-worker`.
       - Если lock взят: спавнит detached background-процесс `save-worker.ts` и отпускает lock.
       - Если worker уже бежит (lock занят), просто выходит (worker увидит обновленный `.pending`).
    
    2. `SaveUseCase.runWorker()` (точка входа для background-worker):
       - Бесконечный цикл (`while (true)`):
       - Берет блокирующий lock `save` (сериализация записи).
       - Если `.pending` не существует -> выходит из цикла (нечего сохранять).
       - Удаляет (unlink) `.pending` файл.
       - Ждет `300ms` (debounce window, чтобы собрать пачку эвентов).
       - Вызывает `TmuxCollector.collectAndSerialize()`.
       - Записывает атомарно результат (используя формат имени как в resurrect: `tmux_resurrect_YYYYMMDDTHHMMSS.txt`).
       - Обновляет symlink `last` -> новый файл.
       - Отпускает lock `save`.
    
    Реализовать класс `SaveUseCase` с этими двумя методами, плюс конфигурацией путей (папка для сохранений: `~/.local/share/tmux/resurrect`).
  </action>
  <verify>
    Написать unit test для `SaveUseCase.runWorker()`, и имитировать множественные вызовы `triggerSave()`.
  </verify>
  <done>
    `SaveUseCase` сериализует вызовы, использует `.pending` флаг для избежания лишних сохранений и потери эвентов во время сохранения.
  </done>
</task>

<task type="auto">
  <name>Implement CLI entry points (hook and worker)</name>
  <files>
    src/cli/save-hook.ts
    src/cli/save-worker.ts
  </files>
  <action>
    **save-hook.ts**:
    1. Читает `process.argv` для получения имени события (чисто для логов).
    2. Инициализирует `SaveUseCase`.
    3. Вызывает `triggerSave()`.
    4. Осуществляет мгновенный выход (`process.exit(0)`).
    
    **save-worker.ts**:
    1. Инициализирует `SaveUseCase` и `Logger`.
    2. Вызывает `runWorker()`.
    3. В случае ошибок - логирует их через `Logger`.
  </action>
  <verify>
    Вызвать `bun run src/cli/save-hook.ts test-event` в терминале с запущенным tmux и убедиться, что файл сохранения создается в `~/.local/share/tmux/resurrect/`.
  </verify>
  <done>CLI entry points successfully trigger non-blocking saves with immediate hook return.</done>
</task>

## Success Criteria
- [ ] `save-hook.ts` завершается за &lt;50ms.
- [ ] Множественные быстрые вызовы `save-hook` приводят к макс. 2 сохранениям (одно сразу, одно после).
- [ ] Сохранения пишутся атомарно в директорию resurrect.
