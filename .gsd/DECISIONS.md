# DECISIONS.md — Architecture Decision Records

## ADR-001: Wrapper over Fork
**Date**: 2026-03-02
**Decision**: Build a wrapper around tmux-resurrect rather than forking it
**Rationale**: Easier to maintain, preserves upstream updates
**Consequence**: We can't fix non-atomic writes inside save.sh — must work around them

## ADR-002: Event-Driven over Timer
**Date**: 2026-03-02
**Decision**: Use tmux hooks for save triggers instead of continuum's timer
**Rationale**: Saves happen immediately on change, no stale data window
**Consequence**: Need proper debounce to avoid save storms during rapid session setup

## ADR-003: No Sleep/Timeout Crutches
**Date**: 2026-03-02
**Decision**: Use proper concurrency primitives (flock, semaphores) instead of sleep/setTimeout
**Rationale**: Sleeps are unreliable — too short = race, too long = slow
**Consequence**: Must design around flock(2), atomic rename, and event-based coordination
