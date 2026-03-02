/**
 * Tmux State Collector — Infrastructure Layer
 *
 * Replaces save.sh — collects tmux state as a single-pass operation
 * and returns a complete resurrect-compatible save file content string.
 *
 * Unlike save.sh which writes to file incrementally (> then >>),
 * this collects everything into memory first, then returns it
 * for atomic writing by the caller.
 */

import type { TmuxState } from "../domain/types";
import { createLogger, type Logger } from "./logger";
import { TmuxClient } from "./tmux-client";
import {
    serializePane,
    serializeWindow,
    serializeState,
    serializeGroupedSession,
    composeSaveFile,
} from "./resurrect-compat";

export class TmuxCollector {
    private readonly client: TmuxClient;
    private readonly logger: Logger;

    constructor(client?: TmuxClient, logger?: Logger) {
        this.client = client ?? new TmuxClient();
        this.logger = logger ?? createLogger("tmux-collector");
    }

    /**
     * Collect the complete tmux state.
     * Returns structured data for further processing.
     */
    async collectState(): Promise<TmuxState> {
        const startTime = performance.now();

        const [panes, windows, state, groupedSessions] = await Promise.all([
            this.client.listPanesRaw(),
            this.client.listWindowsRaw(),
            this.client.getState(),
            this.client.listGroupedSessions(),
        ]);

        // Fill in automatic-rename for each window
        await Promise.all(
            windows.map(async (win) => {
                win.automaticRename = await this.client.getAutomaticRename(
                    win.sessionName,
                    win.windowIndex,
                );
            }),
        );

        const durationMs = Math.round(performance.now() - startTime);
        this.logger.info("Tmux state collected", {
            sessionCount: new Set(panes.map((p) => p.sessionName)).size,
            windowCount: windows.length,
            paneCount: panes.length,
            durationMs,
        });

        return { panes, windows, state, groupedSessions };
    }

    /**
     * Collect tmux state and serialize to resurrect-compatible format.
     * This is the main entry point — returns content ready for atomic write.
     *
     * @returns Complete save file content string
     *
     * @example
     * const collector = new TmuxCollector();
     * const content = await collector.collectAndSerialize();
     * await atomicWrite(savePath, content);
     */
    async collectAndSerialize(): Promise<string> {
        const state = await this.collectState();

        // Build grouped session set for filtering
        const groupedSessionNames = new Set(
            state.groupedSessions.map((gs) => gs.groupedSessionName),
        );

        // Serialize panes (skip grouped sessions, get full commands)
        const paneLines: string[] = [];
        for (const pane of state.panes) {
            if (groupedSessionNames.has(pane.sessionName)) continue;

            const fullCommand = await this.client.getPaneFullCommand(pane.panePid);
            // Escape spaces in directory path (resurrect convention)
            const serializedPane = serializePane(pane, fullCommand);
            paneLines.push(serializedPane);
        }

        // Serialize windows (skip grouped sessions)
        const windowLines: string[] = [];
        for (const win of state.windows) {
            if (groupedSessionNames.has(win.sessionName)) continue;
            windowLines.push(serializeWindow(win));
        }

        // Serialize state
        const stateLine = state.state ? serializeState(state.state) : null;

        // Serialize grouped sessions
        const groupedLines = state.groupedSessions.map(serializeGroupedSession);

        // Compose final file
        const content = composeSaveFile(
            paneLines,
            windowLines,
            stateLine,
            groupedLines,
        );

        this.logger.info("Save file serialized", {
            paneLines: paneLines.length,
            windowLines: windowLines.length,
            groupedLines: groupedLines.length,
            contentSize: Buffer.byteLength(content, "utf-8"),
        });

        return content;
    }
}
