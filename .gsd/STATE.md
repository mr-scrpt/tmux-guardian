# STATE.md — Project Memory

> **Last Updated**: 2026-03-02T16:39:00+02:00

## Current Position
- **Phase**: Not started
- **Next Action**: `/plan 1` — Create Phase 1 execution plan

## Key Decisions
- Wrapper approach over resurrect (no fork)
- Event-driven saves (no continuum timer)
- Any language/runtime acceptable — choose by reliability
- Linux-only (systemd, flock, inotify OK)

## Known Issues
- tmux-resurrect save.sh does non-atomic writes (> then >> redirects)
- continuum_save.sh runs save in background (&) with no completion tracking
- tmux_safe_save uses mkdir-based lock (not flock, no deadlock protection)
- systemd TimeoutStopSec=30 may not be enough for large pane contents
- tmux-keeper references in tmux_core.ts are dead code
