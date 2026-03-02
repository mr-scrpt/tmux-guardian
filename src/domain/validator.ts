/**
 * Save File Validator — Domain Layer
 *
 * Structural validation of tmux-resurrect save files.
 * Pure function, no I/O — works on string content.
 */

import type { ValidationResult } from "./types";

const TAB = "\t";

/**
 * Validate the content of a tmux-resurrect save file.
 *
 * Checks structural integrity:
 * - Has at least 1 "pane" line
 * - Has at least 1 "window" line
 * - Has exactly 1 "state" line
 * - No empty required fields (session_name, window_index, dir)
 * - Pane count >= window count
 *
 * @param content - Raw content of the save file
 * @returns ValidationResult with errors if invalid
 *
 * @example
 * const result = validateSaveContent(fileContent);
 * if (!result.valid) {
 *   console.error("Corrupted save file:", result.errors);
 * }
 */
export function validateSaveContent(content: string): ValidationResult {
    const errors: string[] = [];
    const lines = content.split("\n").filter((l) => l.trim().length > 0);

    if (lines.length === 0) {
        return {
            valid: false,
            errors: ["Empty file — no lines found"],
            sessionCount: 0,
            windowCount: 0,
            paneCount: 0,
            hasStateLine: false,
        };
    }

    // Count line types
    const paneLines = lines.filter((l) => l.startsWith(`pane${TAB}`));
    const windowLines = lines.filter((l) => l.startsWith(`window${TAB}`));
    const stateLines = lines.filter((l) => l.startsWith(`state${TAB}`));
    const groupedLines = lines.filter((l) =>
        l.startsWith(`grouped_session${TAB}`),
    );

    // Check required line types exist
    if (paneLines.length === 0) {
        errors.push("No pane lines found — file has no pane data");
    }

    if (windowLines.length === 0) {
        errors.push("No window lines found — file has no window data");
    }

    if (stateLines.length === 0) {
        errors.push("No state line found — file is incomplete");
    }

    if (stateLines.length > 1) {
        errors.push(
            `Multiple state lines found (${stateLines.length}) — file may be concatenated`,
        );
    }

    // Check pane count >= window count (every window has at least 1 pane)
    if (paneLines.length > 0 && windowLines.length > 0) {
        if (paneLines.length < windowLines.length) {
            errors.push(
                `Pane count (${paneLines.length}) < window count (${windowLines.length}) — data mismatch`,
            );
        }
    }

    // Validate pane lines have required fields
    for (let i = 0; i < paneLines.length; i++) {
        const parts = paneLines[i]!.split(TAB);
        // Format: pane\tsession\twindow_num\tactive\tflags\tpane_idx\ttitle\tdir\tpane_active\tcmd\tfull_cmd
        if (parts.length < 10) {
            errors.push(`Pane line ${i + 1}: too few fields (${parts.length}, need ≥10)`);
            continue;
        }

        const sessionName = parts[1];
        const dir = parts[7];

        if (!sessionName || sessionName.trim().length === 0) {
            errors.push(`Pane line ${i + 1}: empty session name`);
        }

        if (!dir || dir.trim().length === 0) {
            errors.push(`Pane line ${i + 1}: empty directory path`);
        }
    }

    // Validate window lines have required fields
    for (let i = 0; i < windowLines.length; i++) {
        const parts = windowLines[i]!.split(TAB);
        // Format: window\tsession\twindow_num\tname\tactive\tflags\tlayout\tauto_rename
        if (parts.length < 7) {
            errors.push(`Window line ${i + 1}: too few fields (${parts.length}, need ≥7)`);
            continue;
        }

        const sessionName = parts[1];
        if (!sessionName || sessionName.trim().length === 0) {
            errors.push(`Window line ${i + 1}: empty session name`);
        }
    }

    // Count unique sessions
    const sessionNames = new Set<string>();
    for (const line of paneLines) {
        const sessionName = line.split(TAB)[1];
        if (sessionName) sessionNames.add(sessionName);
    }

    return {
        valid: errors.length === 0,
        errors,
        sessionCount: sessionNames.size,
        windowCount: windowLines.length,
        paneCount: paneLines.length,
        hasStateLine: stateLines.length === 1,
    };
}

/**
 * Quick size-based check (fast pre-filter before structural validation).
 */
export function isFileSizePlausible(sizeBytes: number): boolean {
    // A minimal valid file (1 session, 1 window, 1 pane, 1 state) is ~200-300 bytes.
    // Anything under 100 bytes is definitely corrupt.
    return sizeBytes >= 100;
}
