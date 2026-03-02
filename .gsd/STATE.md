# STATE.md — Project Memory

> **Last Updated**: 2026-03-02T16:48:00+02:00

## Current Position
- **Phase**: 1 — Foundation & Architecture
- **Task**: Planning complete
- **Status**: Ready for execution

## Next Steps
1. `/execute 1` — Run all Phase 1 plans

## Plans
- `1-PLAN.md` — Project setup + logger + flock + atomic-writer (3 tasks)
- `2-PLAN.md` — Domain types + validator + tmux-client + collector (2 tasks)

## Key Decisions
- Wrapper approach over resurrect (no fork)
- **Custom save replaces save.sh** — atomic write, same TSV format
- Event-driven saves (no continuum timer)
- Bun runtime (fast cold start, TypeScript, fsync support)
- Linux-only (systemd, flock, inotify OK)

## Known Issues
- tmux-resurrect save.sh does non-atomic writes → replaced by our tmux-collector
- tmux_safe_save uses mkdir-based lock → replaced by flock
- tmux-keeper references in tmux_core.ts are dead code → will be removed
