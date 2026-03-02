---
phase: 2
plan: 2
wave: 2
---

# Plan 2.2: Tmux Configuration & Integration

## Objective
Интегрировать Event-Driven Save Engine непосредственно в конфигурацию tmux (`tmux.conf`). Заменить устаревшие плагины (continuum) и скрипты на новые, быстрые хуки.

## Context
- config/tmux.conf
- .gsd/SPEC.md
- [implementation_plan.md](file:///home/mr/.gemini/antigravity/brain/a8960993-3d4f-43d8-9177-5e41a43eb964/implementation_plan.md)

## Tasks

<task type="auto">
  <name>Clean up old save mechanisms and add Tmux Guardian hooks</name>
  <files>
    config/tmux.conf
  </files>
  <action>
    1. Найти и удалить строки, связанные с плагином `tmux-continuum` (например, `set -g @plugin 'tmux-plugins/tmux-continuum'`).
    2. Найти и удалить старые кастомные хуки сохранения (содержащие `bin/tmux_safe_save` или `tmux-guardian`).
    3. Добавить в конец файла блок `Tmux Guardian — Event-Driven Hooks`:
       Для следующих событий: `session-created`, `session-closed`, `session-renamed`, `window-linked`, `window-unlinked`, `window-renamed`, `pane-exited`.
       
       Команда хука должна выглядеть так:
       `set-hook -g [EVENT-NAME] 'run-shell -b "bun run ~/Hellkitchen/solution/tmux/src/cli/save-hook.ts [EVENT-NAME] >/dev/null 2>&1"'`
       (Флаг `-b` гарантирует, что tmux не заблокируется).
  </action>
  <verify>
    Убедиться, что `config/tmux.conf` не содержит ни `continuum`, ни старых bash-скриптов `tmux_safe_save`. А все нужные хуки добавлены корректно.
  </verify>
  <done>
    Конфигурация очищена от таймерных сохранений и переведена на мгновенные событийно-ориентированные вызовы.
  </done>
</task>

<task type="auto">
  <name>Reload tmux config to apply hooks (if tmux is running)</name>
  <files />
  <action>
    Выполнить команду `tmux source-file ~/Hellkitchen/solution/tmux/config/tmux.conf` (или через скрипт `bin/tconf`).
  </action>
  <verify>
    Проверить список хуков через `tmux show-hooks -g` и убедиться, что вызовы идут на `save-hook.ts`.
  </verify>
  <done>
    Живой сервер tmux использует новые хуки без перезагрузки системы.
  </done>
</task>

## Success Criteria
- [ ] Быстрые действия (создать/удалить 5 окон) вызывают только 1-2 записи в логе благодаря debouncing.
- [ ] Обычные действия с tmux (создание панелей, окон) не тормозят интерфейс (zero lag).
- [ ] Continuum полностью удален.
