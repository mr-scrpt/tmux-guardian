/**
 * Tmux Client — Infrastructure Layer
 *
 * Typed wrapper for tmux CLI commands.
 * Single point of contact for all tmux interactions.
 */

import type {
    PaneInfo,
    WindowInfo,
    StateInfo,
    GroupedSessionInfo,
} from "../domain/types";
import { createLogger, type Logger } from "./logger";

const TAB = "\t";

export class TmuxClient {
    private readonly logger: Logger;

    constructor(logger?: Logger) {
        this.logger = logger ?? createLogger("tmux-client");
    }

    /**
     * Execute a tmux command and return stdout.
     */
    async exec(args: string[], ignoreError = false): Promise<string> {
        const proc = Bun.spawn(["tmux", ...args], {
            stdout: "pipe",
            stderr: "pipe",
        });

        const stdout = await new Response(proc.stdout).text();
        const stderr = await new Response(proc.stderr).text();
        const exitCode = await proc.exited;

        if (exitCode !== 0 && !ignoreError) {
            this.logger.error("tmux command failed", {
                args: args.join(" "),
                exitCode,
                stderr: stderr.trim(),
            });
            throw new Error(`tmux ${args.join(" ")} failed: ${stderr.trim()}`);
        }

        return stdout.trim();
    }

    /**
     * List all panes across all sessions with full format string.
     * Returns raw pane data matching resurrect save.sh format.
     */
    async listPanesRaw(): Promise<PaneInfo[]> {
        const format = [
            "#{session_name}",
            "#{window_index}",
            "#{window_active}",
            ":#{window_flags}",
            "#{pane_index}",
            "#{pane_title}",
            ":#{pane_current_path}",
            "#{pane_active}",
            "#{pane_current_command}",
            "#{pane_pid}",
            "#{history_size}",
        ].join(TAB);

        const output = await this.exec(["list-panes", "-a", "-F", format], true);
        if (!output) return [];

        return output.split("\n").map((line) => {
            const parts = line.split(TAB);
            return {
                sessionName: parts[0] ?? "",
                windowIndex: parseInt(parts[1] ?? "0", 10),
                windowActive: parts[2] === "1",
                windowFlags: parts[3] ?? "",
                paneIndex: parseInt(parts[4] ?? "0", 10),
                paneTitle: parts[5] ?? "",
                currentPath: parts[6] ?? "",
                paneActive: parts[7] === "1",
                currentCommand: parts[8] ?? "",
                panePid: parseInt(parts[9] ?? "0", 10),
                historySize: parseInt(parts[10] ?? "0", 10),
            };
        });
    }

    /**
     * List all windows across all sessions with full format string.
     */
    async listWindowsRaw(): Promise<WindowInfo[]> {
        const format = [
            "#{session_name}",
            "#{window_index}",
            ":#{window_name}",
            "#{window_active}",
            ":#{window_flags}",
            "#{window_layout}",
        ].join(TAB);

        const output = await this.exec(["list-windows", "-a", "-F", format], true);
        if (!output) return [];

        return output
            .split("\n")
            .filter((l) => l.trim())
            .map((line) => {
                const parts = line.split(TAB);
                // Get automatic-rename for each window
                return {
                    sessionName: parts[0] ?? "",
                    windowIndex: parseInt(parts[1] ?? "0", 10),
                    windowName: parts[2] ?? "",
                    windowActive: parts[3] === "1",
                    windowFlags: parts[4] ?? "",
                    windowLayout: parts[5] ?? "",
                    automaticRename: "", // filled in separately
                };
            });
    }

    /**
     * Get automatic-rename option for a specific window.
     */
    async getAutomaticRename(
        sessionName: string,
        windowIndex: number,
    ): Promise<string> {
        try {
            const result = await this.exec(
                [
                    "show-window-options",
                    "-vt",
                    `${sessionName}:${windowIndex}`,
                    "automatic-rename",
                ],
                true,
            );
            return result || ":";
        } catch {
            return ":";
        }
    }

    /**
     * Get current client state (active session, last session).
     * If not attached to a client (e.g. running via systemd), falls back to
     * picking the most recently used session.
     */
    async getState(): Promise<StateInfo | null> {
        try {
            const format = `#{client_session}${TAB}#{client_last_session}`;
            const output = await this.exec(["display-message", "-p", format], true);

            // If output has data, use it
            if (output && output.trim()) {
                const parts = output.split(TAB);
                if (parts[0] && parts[0].trim()) {
                    return {
                        clientSession: parts[0],
                        clientLastSession: parts[1] ?? "",
                    };
                }
            }

            // Fallback: we are running outside a client (e.g. background service)
            // Just pick the first session (tmux list-sessions is sorted alphabetically usually,
            // we'll just take the first one available)
            const sessionsOutput = await this.exec(["list-sessions", "-F", "#{session_name}"], true);
            if (!sessionsOutput) return null;

            const sessions = sessionsOutput.split("\n").filter((l) => l.trim());
            if (sessions.length === 0) return null;

            return {
                clientSession: sessions[0] ?? "",
                clientLastSession: sessions[1] ?? "",
            };
        } catch {
            return null;
        }
    }

    /**
     * List grouped sessions.
     */
    async listGroupedSessions(): Promise<GroupedSessionInfo[]> {
        const format = [
            "#{session_grouped}",
            "#{session_group}",
            "#{session_id}",
            "#{session_name}",
        ].join(TAB);

        const output = await this.exec(["list-sessions", "-F", format], true);
        if (!output) return [];

        const lines = output.split("\n").filter((l) => l.startsWith("1"));
        const grouped: GroupedSessionInfo[] = [];
        let currentGroup = "";
        let originalSession = "";

        for (const line of lines) {
            const parts = line.substring(2).split(TAB); // skip "1\t"
            const group = parts[0] ?? "";
            const sessionName = parts[2] ?? "";

            if (group !== currentGroup) {
                originalSession = sessionName;
                currentGroup = group;
            } else {
                grouped.push({
                    groupedSessionName: sessionName,
                    originalSession,
                    alternateWindowIndex: "",
                    activeWindowIndex: "",
                });
            }
        }

        return grouped;
    }

    /**
     * Check if a session exists.
     */
    async hasSession(name: string): Promise<boolean> {
        try {
            await this.exec(["has-session", "-t", name]);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Kill a specific session.
     */
    async killSession(name: string): Promise<void> {
        await this.exec(["kill-session", "-t", name], true);
    }

    /**
     * List session names.
     */
    async listSessionNames(): Promise<string[]> {
        const output = await this.exec(
            ["list-sessions", "-F", "#{session_name}"],
            true,
        );
        if (!output) return [];
        return output.split("\n").filter((l) => l.trim());
    }

    /**
     * Count total sessions.
     */
    async sessionCount(): Promise<number> {
        const names = await this.listSessionNames();
        return names.length;
    }

    /**
     * Display a message in tmux status line.
     */
    async displayMessage(message: string): Promise<void> {
        await this.exec(["display-message", message], true);
    }

    /**
     * Get the full command running in a pane by its PID.
     * Uses ps command strategy (same as resurrect default).
     */
    async getPaneFullCommand(panePid: number): Promise<string> {
        try {
            const proc = Bun.spawn(
                ["ps", "-o", "args=", "-p", String(panePid)],
                { stdout: "pipe", stderr: "pipe" },
            );
            const stdout = await new Response(proc.stdout).text();
            await proc.exited;
            return stdout.trim();
        } catch {
            return "";
        }
    }
}
