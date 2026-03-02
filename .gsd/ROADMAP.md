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
**Status**: ⬜ Not Started
**Objective**: Реализовать tmux hook handler с debounce через proper concurrency и интеграцию с tmux-resurrect save
**Requirements**: Tmux hook integration, event coalescing/debounce, resurrect wrapper

### Phase 3: Systemd Lifecycle Manager
**Status**: ⬜ Not Started
**Objective**: Переписать tmanager и tmux.service для надёжного save-on-stop и restore-on-start
**Requirements**: ExecStop save with fsync, ExecStartPost restore, systemd-init session management

### Phase 4: Session Launcher Integration
**Status**: ⬜ Not Started
**Objective**: Интегрировать tdev/tconf с новой системой (lock во время setup, auto-save после завершения)
**Requirements**: Session creation lock, post-setup save trigger, cleanup of tmux-keeper references

### Phase 5: Verification & Hardening
**Status**: ⬜ Not Started
**Objective**: End-to-end тестирование всех сценариев, stress-тесты race conditions, финальная полировка
**Requirements**: All success criteria from SPEC pass, stress test concurrent saves, shutdown simulation
