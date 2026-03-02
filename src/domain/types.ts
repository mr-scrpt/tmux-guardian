/**
 * Domain Types — Pure type definitions
 *
 * No I/O, no side effects. Used across all layers.
 */

// ============================================================================
// Tmux State Types (collected from tmux server)
// ============================================================================

export interface PaneInfo {
    sessionName: string;
    windowIndex: number;
    windowActive: boolean;
    windowFlags: string;
    paneIndex: number;
    paneTitle: string;
    currentPath: string;
    paneActive: boolean;
    currentCommand: string;
    panePid: number;
    historySize: number;
}

export interface WindowInfo {
    sessionName: string;
    windowIndex: number;
    windowName: string;
    windowActive: boolean;
    windowFlags: string;
    windowLayout: string;
    automaticRename: string;
}

export interface StateInfo {
    clientSession: string;
    clientLastSession: string;
}

export interface GroupedSessionInfo {
    groupedSessionName: string;
    originalSession: string;
    alternateWindowIndex: string;
    activeWindowIndex: string;
}

export interface TmuxState {
    panes: PaneInfo[];
    windows: WindowInfo[];
    state: StateInfo | null;
    groupedSessions: GroupedSessionInfo[];
}

// ============================================================================
// Save/Restore Result Types
// ============================================================================

export interface SaveResult {
    success: boolean;
    filePath: string;
    fileSize: number;
    sessionCount: number;
    windowCount: number;
    paneCount: number;
    timestamp: string;
    durationMs: number;
}

export interface RestoreResult {
    success: boolean;
    sessionCount: number;
    fromFile: string;
    durationMs: number;
    error?: string;
}

// ============================================================================
// Validation Types
// ============================================================================

export interface ValidationResult {
    valid: boolean;
    errors: string[];
    sessionCount: number;
    windowCount: number;
    paneCount: number;
    hasStateLine: boolean;
}

// ============================================================================
// Session Blueprint Types (for session creation scripts)
// ============================================================================

export interface WindowBlueprint {
    name: string;
    dir?: string;
    cmd?: string;
    fallbackCmd?: string;
    focus?: boolean;
}

export interface SessionBlueprint {
    sessionName: string;
    windows: WindowBlueprint[];
}

// ============================================================================
// Process Command Info (for resurrect compatibility)
// ============================================================================

export interface PaneFullCommand {
    panePid: number;
    fullCommand: string;
}
