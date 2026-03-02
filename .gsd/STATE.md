# STATE.md — Project Memory

> **Last Updated**: 2026-03-02T17:35:00+02:00

## Current Position
- **Phase**: 2 — Event-Driven Save Engine
- **Task**: Planning complete
- **Status**: Ready for execution

## Next Steps
1. `/execute 2` — Run all Phase 2 plans

## Plans
- `1-PLAN.md` (Wave 1): `save-usecase.ts` and `save-hook.ts`/`save-worker.ts` with file-based locking/debounce.
- `2-PLAN.md` (Wave 2): Integrate new hooks into `config/tmux.conf`, remove continuum and old bash save hooks.

## Key Decisions
- Wrapper approach over resurrect (no fork)
- Custom save replaces save.sh (single pass generation -> atomic write via temp file)
- Hook Storm Protection: detached worker spawned by hook, debouncing via `.pending` file flag and blocking `flock`.
- Bun runtime for speed and JS APIs.
- Typed DOM-like `Validator` layer for resurrect logic guarantees.

## Known Issues
- Systemd hook for `ExecStop` not yet implemented (will be in Phase 3 `guardian.ts`).
