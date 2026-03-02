---
phase: 4
plan: 2
wave: 2
---

# Plan 4.2: Integration & Cleanup

## Objective
Обновить пользовательские скрипты `tdev` и `tconf` для использования нового лаунчера. Удалить старый `tmux_core.ts`.

## Context
- bin/tdev
- bin/tconf
- bin/tmux_core.ts

## Tasks

<task type="auto">
  <name>Update bin scripts</name>
  <files>
    bin/tconf
    bin/tdev
  </files>
  <action>
    Изменить импорты в `bin/tconf` и `bin/tdev`:
    Вместо `import { launchSession, SessionBlueprint } from "./tmux_core";`
    сделать:
    `import { launchSession, type SessionBlueprint } from "../src/cli/launcher";`
  </action>
  <verify>
    Проверить сборку/импорты, запустив `bun run bin/tdev dummy --help` (или аналогичный dry run, лишь бы импорты не падали).
  </verify>
  <done>
    Пользовательские скрипты ссылаются на новый `launcher.ts`.
  </done>
</task>

<task type="auto">
  <name>Cleanup legacy core</name>
  <files>
    bin/tmux_core.ts
  </files>
  <action>
    Удалить файл `bin/tmux_core.ts`, так как он полностью заменён.
  </action>
  <verify>
    Файл `bin/tmux_core.ts` должен отсутствовать.
  </verify>
  <done>
    Legacy-код удалён из `bin/`.
  </done>
</task>

## Success Criteria
- [ ] `./bin/tconf` корректно запускает сессию без гонок.
- [ ] `./bin/tdev dummy` запускает сессию без гонок.
