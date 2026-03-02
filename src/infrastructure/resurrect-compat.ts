/**
 * Resurrect Compatibility Layer — Infrastructure Layer
 *
 * Serializes/deserializes tmux state in the exact format
 * that tmux-resurrect uses, so restore.sh can read our files.
 *
 * Format reference: config/plugins/tmux-resurrect/scripts/save.sh
 * Delimiter: TAB (\t)
 * Line types: pane, window, state, grouped_session
 */

import type {
    PaneInfo,
    WindowInfo,
    StateInfo,
    GroupedSessionInfo,
    PaneFullCommand,
} from "../domain/types";

const TAB = "\t";

/**
 * Serialize a pane to a resurrect-compatible TSV line.
 *
 * Format: pane\tsession\twindow_num\tactive\tflags\tpane_idx\ttitle\tdir\tpane_active\tcommand\t:full_command
 */
export function serializePane(
    pane: PaneInfo,
    fullCommand: string = "",
): string {
    const parts = [
        "pane",
        pane.sessionName,
        String(pane.windowIndex),
        pane.windowActive ? "1" : "0",
        pane.windowFlags, // already has : prefix from tmux format
        String(pane.paneIndex),
        pane.paneTitle,
        pane.currentPath, // already has : prefix from tmux format
        pane.paneActive ? "1" : "0",
        pane.currentCommand,
        `:${fullCommand}`,
    ];
    return parts.join(TAB);
}

/**
 * Serialize a window to a resurrect-compatible TSV line.
 *
 * Format: window\tsession\twindow_num\tname\tactive\tflags\tlayout\tauto_rename
 */
export function serializeWindow(window: WindowInfo): string {
    const parts = [
        "window",
        window.sessionName,
        String(window.windowIndex),
        window.windowName, // already has : prefix from tmux format
        window.windowActive ? "1" : "0",
        window.windowFlags, // already has : prefix from tmux format
        window.windowLayout,
        window.automaticRename || ":",
    ];
    return parts.join(TAB);
}

/**
 * Serialize state to a resurrect-compatible TSV line.
 *
 * Format: state\tclient_session\tclient_last_session
 */
export function serializeState(state: StateInfo): string {
    return ["state", state.clientSession, state.clientLastSession].join(TAB);
}

/**
 * Serialize a grouped session to a resurrect-compatible TSV line.
 *
 * Format: grouped_session\tgrouped_name\toriginal\t:alt_window\t:active_window
 */
export function serializeGroupedSession(gs: GroupedSessionInfo): string {
    return [
        "grouped_session",
        gs.groupedSessionName,
        gs.originalSession,
        `:${gs.alternateWindowIndex}`,
        `:${gs.activeWindowIndex}`,
    ].join(TAB);
}

/**
 * Compose a complete resurrect-format save file from tmux state parts.
 * Ordering matches save.sh: grouped_sessions → panes → windows → state
 */
export function composeSaveFile(
    paneLines: string[],
    windowLines: string[],
    stateLine: string | null,
    groupedSessionLines: string[] = [],
): string {
    const lines: string[] = [];

    if (groupedSessionLines.length > 0) {
        lines.push(...groupedSessionLines);
    }

    lines.push(...paneLines);
    lines.push(...windowLines);

    if (stateLine) {
        lines.push(stateLine);
    }

    return lines.join("\n") + "\n";
}

/**
 * Parse a resurrect save file into typed data.
 * Used for reading existing backup files.
 */
export function parseSaveFile(content: string): {
    panes: string[];
    windows: string[];
    state: string | null;
    grouped: string[];
} {
    const lines = content.split("\n").filter((l) => l.trim());

    return {
        panes: lines.filter((l) => l.startsWith(`pane${TAB}`)),
        windows: lines.filter((l) => l.startsWith(`window${TAB}`)),
        state: lines.find((l) => l.startsWith(`state${TAB}`)) ?? null,
        grouped: lines.filter((l) => l.startsWith(`grouped_session${TAB}`)),
    };
}
