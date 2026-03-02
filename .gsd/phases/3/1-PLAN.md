---
phase: 3
plan: 1
wave: 1
---

# Plan 3.1: Application Lifecycle & Guardian CLI

## Objective
Реализовать `RestoreUseCase` для безопасного восстановления сессий и `LifecycleService` для обработки системных событий start/stop. Реализовать CLI entry point `guardian.ts`, заменяющий старый bash-скрипт `tmanager`.

## Context
- .gsd/SPEC.md
- src/domain/validator.ts
- src/application/save-usecase.ts
- bin/tmanager (legacy reference)

## Tasks

<task type="auto">
  <name>Implement Restore Use Case</name>
  <files>
    src/application/restore-usecase.ts
  </files>
  <action>
    Создать класс `RestoreUseCase`:
    1. Находит `last` symlink в `~/.local/share/tmux/resurrect/`.
    2. Читает содержимое и прогоняет через `validateSaveContent(content)`.
    3. Если файл невалиден (или пуст) -> попытаться найти предыдущий `.txt` файл, либо просто залогировать ошибку и прервать restore.
    4. Если валиден -> очистить старый resurrect лок (`/tmp/tmux_save.lock` или аналогичные артефакты) и выполнить оригинальный `~/.config/tmux/plugins/tmux-resurrect/scripts/restore.sh` через `Bun.spawn` или `exec`.
    5. После успешного restore, если сессий > 1, убить `systemd-init` dummy session (как делал старый tmanager).
  </action>
  <verify>
    Написать unit test для логики выбора/валидации (мокая ФС или tmux) ИЛИ просто реализовать код с хорошим логированием. 
  </verify>
  <done>
    `RestoreUseCase` восстанавливает сессии только если save-файл структурно валиден.
  </done>
</task>

<task type="auto">
  <name>Implement Lifecycle Manager and Guardian CLI</name>
  <files>
    src/application/lifecycle.ts
    src/cli/guardian.ts
  </files>
  <action>
    **lifecycle.ts**:
    1. `handleStart()`: вызывает `RestoreUseCase.execute()`.
    2. `handleStop()`: 
       - Инициирует финальное принудительное сохранение через `TmuxCollector` и `atomicWrite` (напрямую, без debounce воркера, так как система выключается).
       - Очищает мусор (например, старые сокеты, nvim embed процессы, tmux-spawn scopes из systemd как делал старый tmanager).
       - Выполняет `tmux kill-server`.
       
    **guardian.ts**:
    CLI обертка для `systemd`. Читает аргумент (`start` или `stop`) и вызывает соответствующий метод из `LifecycleService`. Отлавливает ошибки и логирует.
  </action>
  <verify>
    Выполнить `bun run src/cli/guardian.ts` без аргументов и убедиться, что он просит передать `start` или `stop`.
  </verify>
  <done>
    Lifecycle сервис корректно обрабатывает start/stop и экспонируется через `guardian.ts`.
  </done>
</task>

## Success Criteria
- [ ] `RestoreUseCase` не падает при пустом/отсутствующем файле сохранения.
- [ ] `guardian.ts stop` выполняет fsync-based save, убивая сервер только после 100% записи на диск.
