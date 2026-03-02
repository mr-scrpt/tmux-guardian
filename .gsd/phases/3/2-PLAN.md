---
phase: 3
plan: 2
wave: 2
---

# Plan 3.2: Systemd Lifecycle Integration

## Objective
Внедрить `guardian.ts` в `tmux.service`, обеспечивая надёжный запуск и выключение tmux-сервера со всеми восстановлениями и сохранениями. Удалить старые скрипты `tmanager` и обвязку для починки локов.

## Context
- service/tmux.service
- bin/tmanager
- .gsd/SPEC.md

## Tasks

<task type="auto">
  <name>Update tmux.service systemd unit</name>
  <files>
    service/tmux.service
  </files>
  <action>
    Изменить вызовы `ExecStartPost` и `ExecStop` в `service/tmux.service`:
    
    1. `ExecStartPost` должен вызывать `bun run ~/Hellkitchen/solution/tmux/src/cli/guardian.ts start`. (Использовать `~` или абсолютный `%h/...` как было).
    2. `ExecStop` должен вызывать `bun run ~/Hellkitchen/solution/tmux/src/cli/guardian.ts stop`.
    3. Убедиться, что `TimeoutStopSec=30` (или больше) остался на месте, т.к. `guardian stop` делает fsync и ждет завершения.
  </action>
  <verify>
    Проверить синтаксис `service/tmux.service` и наличие новых путей.
  </verify>
  <done>
    `tmux.service` больше не зависит от старого bash-tmanager-а и ссылается на стабильный TS CLI.
  </done>
</task>

<task type="auto">
  <name>Reload systemd and restart tmux service</name>
  <files />
  <action>
    (Опционально) Скопировать `service/tmux.service` в `~/.config/systemd/user/tmux.service` (или где он лежит у пользователя) либо просто выполнить `systemctl --user daemon-reload` если он засимлинкан.
  </action>
  <verify>
    `systemctl --user status tmux` показывает, что сервис валиден.
  </verify>
  <done>
    Systemd принял изменения.
  </done>
</task>

## Success Criteria
- [ ] `systemctl --user restart tmux` успешно останавливает сервер (создав 100% валидный бекап) и поднимает его заново (восстанавливая сессии).
- [ ] Ошибки `guardian.ts` корректно видны в `journalctl --user -u tmux -e`.
