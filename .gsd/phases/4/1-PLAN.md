---
phase: 4
plan: 1
wave: 1
---

# Plan 4.1: Session Launcher Adapter

## Objective
Создать `src/cli/launcher.ts` на замену старого `bin/tmux_core.ts`. Новый лаунчер будет использовать нативный `file-lock.ts` от Guardian для блокировки фоновых сохранений во время сборки сессии, предотвращая hook storm.

## Context
- .gsd/SPEC.md
- bin/tmux_core.ts (legacy)
- src/infrastructure/file-lock.ts
- src/application/save-usecase.ts

## Tasks

<task type="auto">
  <name>Implement launcher code</name>
  <files>
    src/cli/launcher.ts
  </files>
  <action>
    Создать `src/cli/launcher.ts`, перенеся логику построения сессии из `bin/tmux_core.ts`.
    
    Отличия от старой версии:
    1. Вместо `tmux-keeper lock` использовать `acquireLock("save-exclusive", { timeoutSeconds: 30 })` из `src/infrastructure/file-lock.ts`.
    2. Если лок взять не удалось (timeout) — логировать warning и продолжать сборку рискнув, либо прерывать (лучше warning).
    3. Создать инстанс `SaveUseCase`.
    4. По завершению цикла `for (let i = 0...)` и освобождения `save-exclusive` лока, нужно явно вызвать `saveUseCase.triggerSave("session-build-complete")`, чтобы гарантировать сохранение свежей сессии.
  </action>
  <verify>
    Убедиться в отсутствии синтаксических ошибок: `bun build src/cli/launcher.ts --no-bundle`
  </verify>
  <done>
    `launcher.ts` корректно экспортирует `launchSession` и блокирует параллельные сохранения во время работы.
  </done>
</task>
