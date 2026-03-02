# ROADMAP.md

> **Current Phase**: Not started
> **Milestone**: v1.0

## Must-Haves (from SPEC)

- [ ] Атомарное сохранение (write-to-temp + rename)
- [ ] Event-driven save (tmux hooks)
- [ ] Debounced save (coalesce rapid events)
- [ ] Reliable restore on systemd start
- [ ] Save-file integrity validation
- [ ] Structured logging
- [ ] Clean Architecture

## Phases

### Phase 1: Foundation & Architecture
**Status**: ⬜ Not Started
**Objective**: Спроектировать и реализовать ядро системы — domain-модель, атомарный save, file-level locking
**Requirements**: Atomic writes, flock-based mutex, save-file validation, structured logger

### Phase 2: Event-Driven Save Engine
**Status**: ✅ Complete
**Objective**: Реализовать tmux hook handler с debounce через proper concurrency и интеграцию с tmux-resurrect save
**Requirements**: Tmux hook integration, event coalescing/debounce, resurrect wrapper

### Phase 3: Systemd Lifecycle Manager
**Status**: ✅ Complete
**Objective**: Переписать tmanager и tmux.service для надёжного save-on-stop и restore-on-start
**Requirements**: ExecStop save with fsync, ExecStartPost restore, systemd-init session management

### Phase 4: Session Launcher Integration
**Status**: ✅ Complete
**Objective**: Интегрировать tdev/tconf с новой системой (lock во время setup, auto-save после завершения)
**Requirements**: Session creation lock, post-setup save trigger, cleanup of tmux-keeper references

### Phase 5: Verification & Hardening
**Status**: ✅ Complete
**Objective**: End-to-end тестирование всех сценариев, stress-тесты race conditions, финальная полировка
**Requirements**: All success criteria from SPEC pass, stress test concurrent saves, shutdown simulation

### Phase 6: TPM Plugin Packaging & Open Source Ready
**Status**: ✅ Complete
**Objective**: Упаковать Guardian как TPM плагин, реализовать скрипт инсталляции демона systemd и исправить CWD лаунчеров.
**Requirements**: 
- Перенос файлов для соответствия структуре TPM плагина (`*.tmux` скрипты).
- Написание `install.sh` для автоматического симлинка `tmux.service` и `guardian.ts` бинарников.
- Отделение `tconf`/`tdev` в приватную зону пользователя (вне плагина).
- Исправление бага `tmux new-window` (окна создаются в $HOME вместо целевых папок).

### Phase 7: Security Hardening & GitHub Release
**Status**: 🏃 In Progress
**Objective**: Подготовить пакет к публикации, написать документацию и выложить на GitHub.
**Requirements**: 
- Удалить небезопасный экспорт глобального `$PATH` из `tmux.service`, оставив только директорию с `bun`.
- Написать `README.md` с инструкцией по установке через TPM.
- Использовать `gh repo create` для создания репозитория и пуша кода.
