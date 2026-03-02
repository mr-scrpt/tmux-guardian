/**
 * Application Lifecycle Service
 *
 * Handles the start and stop semantics for the systemd unit.
 * Wraps RestoreUseCase for start, and forces a final save for stop.
 */

import { createLogger, type Logger } from "../infrastructure/logger";
import { RestoreUseCase } from "./restore-usecase";
import { TmuxCollector } from "../infrastructure/tmux-collector";
import { atomicWrite, atomicSymlink } from "../infrastructure/atomic-writer";
import { TmuxClient } from "../infrastructure/tmux-client";

const path = require("path");

export class LifecycleService {
    private readonly logger: Logger;

    constructor(logger?: Logger) {
        this.logger = logger ?? createLogger("lifecycle");
    }

    /**
     * Called by `guardian.ts start` (from ExecStartPost in systemd).
     */
    async handleStart(): Promise<void> {
        this.logger.info("Initializing systemd tmux server startup sequence.");
        const restoreUseCase = new RestoreUseCase({ logger: this.logger });

        // Attempt restore
        const success = await restoreUseCase.execute();

        if (success) {
            this.logger.info("Startup sequence completed successfully.");
        } else {
            this.logger.warn("Startup sequence completed, but no sessions restored.");
        }
    }

    /**
     * Called by `guardian.ts stop` (from ExecStop in systemd).
     * Performs a forced synchronous atomic save and shuts down the server.
     */
    async handleStop(): Promise<void> {
        this.logger.info("Initializing systemd tmux server shutdown sequence.");

        try {
            this.logger.info("Performing final blocking save...");
            await this.performForcedSave();

            this.logger.info("Cleaning up nested processes and lingering states...");
            await this.cleanupEnvironment();

            this.logger.info("Killing tmux server...");
            const tmux = new TmuxClient(this.logger);
            await tmux.exec(["kill-server"], true);

            this.logger.info("Shutdown sequence completed. Goodnight!");

        } catch (err) {
            this.logger.error("Error during shutdown sequence", { error: String(err) });
            throw err;
        }
    }

    /**
     * Bypasses the debounce queue and performs a direct, blocking save to disk.
     */
    private async performForcedSave(): Promise<void> {
        const resurrectDir = path.join(
            process.env["HOME"] || "",
            ".local/share/tmux/resurrect",
        );

        // Collect data
        const collector = new TmuxCollector(undefined, this.logger);
        const content = await collector.collectAndSerialize();

        // Check size to prevent saving empty state if the server is already half-dead
        if (content.length < 100) {
            this.logger.warn("Collected state is too small, likely dead server. Skipping final save.");
            return;
        }

        // Generate filename
        const now = new Date();
        const pad = (n: number) => n.toString().padStart(2, "0");
        const filename = `tmux_resurrect_${now.getFullYear()}${pad(
            now.getMonth() + 1,
        )}${pad(now.getDate())}T${pad(now.getHours())}${pad(
            now.getMinutes(),
        )}${pad(now.getSeconds())}.txt`;

        const targetPath = path.join(resurrectDir, filename);

        // Write atomically
        await atomicWrite(targetPath, content, {
            logger: this.logger,
            mkdirp: true,
        });

        // Update symlink
        const lastLinkPath = path.join(resurrectDir, "last");
        await atomicSymlink(lastLinkPath, filename, { logger: this.logger });

        this.logger.info("Final save written successfully.");
    }

    /**
     * Mirrors the cleanup steps from the old tmanager script.
     */
    private async cleanupEnvironment(): Promise<void> {
        const tmux = new TmuxClient(this.logger);

        // Kill tmux-spawn scopes (if any exist)
        try {
            const killScopesCmd = `systemctl --user list-units --state=running --no-legend | grep "tmux-spawn-" | awk '{print $1}' | xargs -r systemctl --user kill -s SIGKILL`;
            // Use bash explicitly to support pipes and xargs
            const proc = Bun.spawn(["bash", "-c", killScopesCmd], { stderr: "pipe" });
            await proc.exited;
        } catch {
            // Ignored
        }

        // Kill embedded neovim instances that might hold onto handles
        try {
            const proc = Bun.spawn(["bash", "-c", `pgrep -f "nvim --embed" | xargs -r kill -9 || true`], { stderr: "pipe" });
            await proc.exited;
        } catch {
            // Ignored
        }
    }
}
