# SPEC.md — Project Specification

> **Status**: `FINALIZED`

## Vision

Создать надёжную систему персистентности tmux-сессий для Linux (Arch/Fedora), которая гарантирует атомарное сохранение и корректное восстановление сессий при перезагрузке/shutdown. Система работает как wrapper поверх tmux-resurrect, заменяя ненадёжные bash-скрипты на архитектурно чистое решение с proper concurrency primitives вместо таймаутов и sleep.

## Goals

1. **Атомарное сохранение** — save-файлы никогда не оказываются в corrupted состоянии, даже при аварийном завершении
2. **Event-driven сохранение** — сохранение происходит при каждом изменении (создание/закрытие сессии, окна, pane), а не по таймеру
3. **Надёжное восстановление** — после reboot/restart сервиса все сессии, окна и рабочие директории восстанавливаются
4. **Clean Architecture** — код разделён на слои (domain, application, infrastructure), следует SOLID/GRASP
5. **Observability** — structured logging для диагностики проблем

## Non-Goals (Out of Scope)

- Форк/модификация самих плагинов tmux-resurrect и tmux-continuum
- Восстановление запущенных процессов внутри pane (beyond what resurrect does)
- Поддержка macOS (только Linux с systemd)
- GUI или TUI интерфейс
- tmux-continuum (авто-сохранение по таймеру) — заменяется event-driven подходом

## Users

Единственный пользователь — автор, power user tmux на Arch Linux. Использует tmux через systemd user service, создаёт сессии скриптами (tdev, tconf), ожидает что после reboot всё восстановится.

## Constraints

- **Runtime**: Любой (Bun, Node, Deno, или компилируемый язык), выбор по надёжности
- **Systemd**: Интеграция через user service unit
- **Wrapper**: Работает поверх tmux-resurrect, не модифицируя плагин
- **Linux only**: systemd, flock, /tmp, inotify — всё Linux-specific допустимо
- **Concurrency**: Семафоры, мьютексы, flock — НЕ sleep/setTimeout костыли

## Success Criteria

- [ ] Создать 2+ сессии через tdev/tconf → save-файл создаётся автоматически и валиден
- [ ] `systemctl --user stop tmux && systemctl --user start tmux` → сессии восстановлены
- [ ] `sudo reboot` → после логина `tmux attach` показывает все сессии
- [ ] Быстрое создание нескольких сессий подряд → все корректно сохранены (нет race condition)
- [ ] Kills во время save → файл не повреждён (атомарная запись через rename)
- [ ] Structured logs доступны для диагностики в journalctl и/или log-файле
