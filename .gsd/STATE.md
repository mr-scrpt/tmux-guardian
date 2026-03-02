# STATE.md — Project Memory

> **Last Updated**: 2026-03-02T17:50:00+02:00

## Current Position
- **Phase**: 3 — Systemd Lifecycle Manager
- **Task**: Planning complete
- **Status**: Ready for execution

## Next Steps
1. `/execute 3` — Run all Phase 3 plans

## Plans
- `1-PLAN.md` (Wave 1): `RestoreUseCase`, `LifecycleService`, `guardian.ts` CLI.
- `2-PLAN.md` (Wave 2): Integrate `guardian.ts` into systemd `tmux.service`.

## Key Decisions
- No more sleep hacks in the manager, wait on exit natively.
- Guardian CLI exposes explicit commands (`start`, `stop`) matching systemd lifecycle verbs.
- `RestoreUseCase` validates existing resurrect dump before restoring and gracefully kills the empty dummy session.
- `LifecycleService` executes a final fsync save to disk bypassing the debounce queue on stop.
