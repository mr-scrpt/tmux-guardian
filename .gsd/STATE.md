# STATE.md — Project Memory

> **Last Updated**: 2026-03-02T18:15:00+02:00

## Current Position
- **Phase**: 4 — Session Launcher Integration
- **Task**: Planning complete
- **Status**: Ready for execution

## Next Steps
1. `/execute 4` — Run all Phase 4 plans

## Plans
- `1-PLAN.md` (Wave 1): `Session Launcher Adapter` replacing `tmux_core.ts` with `src/cli/launcher.ts`.
- `2-PLAN.md` (Wave 2): `Integration & Cleanup` updating `tdev`/`tconf` and deleting `tmux_core.ts`.

## Key Decisions
- Utilize the `save-exclusive` lock during session creation inside `launcher.ts`. This natively pauses the background `save-worker` from triggering saves while `tmux new-window` and `send-keys` are aggressively firing hooks.
- Added explicit trigger `saveUseCase.triggerSave()` after unlock to ensure the finalized session state is saved immediately.
