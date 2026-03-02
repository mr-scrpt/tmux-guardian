# JOURNAL.md — Project Journal

## 2026-03-02: Project Initialization

Full codebase audit completed. Key findings:

1. **tmux_safe_save** — bash wrapper with mkdir-lock, calls resurrect save.sh, validates file size >600 bytes. Problem: mkdir lock can become stale if process crashes.

2. **tmux_fix_resurrect_silence** — finds valid backup when `last` symlink is broken. Good idea, but reactive fix rather than prevention.

3. **tmanager** — lifecycle manager for systemd. Has `rm -rf /tmp/tmux_save.lock` at start (force-clears stale locks), 1-second sleep in restore. Uses file size audit on stop.

4. **tmux.conf hooks** — 5 tmux events trigger tmux_safe_save. Each hook event spawns a new bash process. Rapid events (e.g., creating 11-window session via tconf) = 11 concurrent save attempts.

5. **Core race condition**: resurrect save.sh writes file incrementally (grouped_sessions > file, panes >> file, windows >> file, state >> file). If process killed between any step, file is partial. The `ln -fs` at the end means `last` symlink only updates on success, BUT the target file itself can be corrupt.

6. **Continuum** has its own lock mechanism (mkdir-based, auto-expires every 100-200s). But we're dropping continuum in favor of event-driven.
