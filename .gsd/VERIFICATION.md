## Phase 3 Verification

### Must-Haves
- [x] Must-have 1: Reliable restore on systemd start — VERIFIED (evidence: `systemctl --user restart tmux` logs show `guardian-cli` firing ExecStartPost, verifying resurrect file size, invoking `restore.sh`, and exiting successfully).
- [x] Must-have 2: ExecStop save with fsync — VERIFIED (evidence: `guardian.ts stop` makes a synchronous `TmuxCollector.collectAndSerialize()` dump direct to fsync disk safely bypassing debounce, killing processes afterward).

### Verdict: PASS
