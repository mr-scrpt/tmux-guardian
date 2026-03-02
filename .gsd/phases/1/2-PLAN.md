---
phase: 1
plan: 2
wave: 1
---

# Plan 1.2: Domain Layer & Tmux Integration

## Objective
Создать domain model (types + validator) и инфраструктуру для работы с tmux: typed CLI wrapper, state collector (замена save.sh), и resurrect format compatibility layer.

## Context
- .gsd/SPEC.md
- .gsd/ROADMAP.md
- src/infrastructure/logger.ts (from Plan 1.1)
- src/infrastructure/atomic-writer.ts (from Plan 1.1)
- config/plugins/tmux-resurrect/scripts/save.sh (format reference)

## Tasks

<task type="auto">
  <name>Create domain types and save file validator</name>
  <files>
    src/domain/types.ts
    src/domain/validator.ts
  </files>
  <action>
    **types.ts:**
    1. SessionInfo: { name, windows: WindowInfo[], isGrouped }
    2. WindowInfo: { index, name, active, flags, layout, panes: PaneInfo[] }
    3. PaneInfo: { index, title, dir, active, command, fullCommand, pid }
    4. SaveResult: { success, filePath, fileSize, sessionCount, windowCount, timestamp }
    5. ValidationResult: { valid, errors: string[], sessionCount, windowCount, paneCount }
    6. SessionBlueprint, WindowBlueprint (migrate from tmux_core.ts)

    **validator.ts:**
    1. validateSaveContent(content: string) → ValidationResult
    2. Checks:
       - Has at least 1 "pane\t" line
       - Has at least 1 "window\t" line
       - Has exactly 1 "state\t" line
       - No empty required fields (session_name, window_index, dir)
       - Pane count >= window count (every window has at least 1 pane)
    3. Pure function, no I/O
  </action>
  <verify>
    Написать unit tests:
    - Valid resurrect file → valid: true
    - Empty file → valid: false, errors include "no pane lines"
    - File without state line → valid: false
    - File with empty session_name → valid: false
  </verify>
  <done>Validator correctly identifies valid and invalid resurrect files with specific error messages</done>
</task>

<task type="auto">
  <name>Implement tmux client and state collector</name>
  <files>
    src/infrastructure/tmux-client.ts
    src/infrastructure/tmux-collector.ts
    src/infrastructure/resurrect-compat.ts
  </files>
  <action>
    **tmux-client.ts:**
    1. Typed wrapper: executes `tmux` commands via Bun.spawn
    2. Methods: listPanes(), listWindows(), listSessions(), displayMessage(), hasSession(), killSession()
    3. Each method returns typed data (parsed from tmux -F format strings)
    4. Error handling with typed errors
    5. Use logger for all commands

    **resurrect-compat.ts:**
    1. serializePanes(panes) → string[] — format panes as resurrect TSV lines
    2. serializeWindows(windows) → string[] — format windows as resurrect TSV lines
    3. serializeState(clientSession, lastSession) → string — format state line
    4. serializeGroupedSessions(groups) → string[] — format grouped session lines
    5. parseResurrectFile(content: string) → { panes, windows, state, grouped }
    6. Match EXACT format from save.sh (tab-delimited, colon-prefixed fields)

    **tmux-collector.ts:**
    1. collectState() → string — complete resurrect-compatible save file content
    2. Uses tmux-client to gather data
    3. Uses resurrect-compat to serialize
    4. Single-pass collection: list-panes → list-windows → display-message
    5. Returns complete content string ready for atomic write
  </action>
  <verify>
    1. Запустить tmux с тестовой сессией
    2. Вызвать collectState()
    3. Сравнить формат output с реальным resurrect save file
    4. Проверить что resurrect restore.sh может прочитать наш файл
  </verify>
  <done>
    - tmux-client correctly parses tmux output into typed data
    - collectState() produces file in exact resurrect format
    - resurrect restore.sh successfully restores from our generated file
  </done>
</task>

## Success Criteria
- [ ] Domain types compile with strict TypeScript
- [ ] Validator catches corrupted files and passes valid ones
- [ ] tmux-collector output matches resurrect save.sh format byte-for-byte (modulo timestamps)
- [ ] resurrect restore.sh can restore from our generated save file
