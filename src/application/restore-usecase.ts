/**
 * Restore Use Case — Application Layer
 *
 * Orchestrates the tmux restore process.
 * Validates the save file before allowing tmux-resurrect to consume it.
 */

import { createLogger, type Logger } from "../infrastructure/logger";
import { validateSaveContent } from "../domain/validator";
import { TmuxClient } from "../infrastructure/tmux-client";
import { acquireLock } from "../infrastructure/file-lock";

const fs = require("fs");
const path = require("path");

export interface RestoreUseCaseConfig {
    /** Directory containing resurrect save files */
    resurrectDir: string;
    /** Path to the tmux-resurrect plugin directory */
    pluginDir: string;
    /** Logger instance */
    logger?: Logger;
}

const HOME = process.env["HOME"] || "";

const DEFAULT_CONFIG: RestoreUseCaseConfig = {
    resurrectDir: path.join(HOME, ".local/share/tmux/resurrect"),
    pluginDir: path.join(HOME, ".config/tmux/plugins/tmux-resurrect"),
};

export class RestoreUseCase {
    private readonly config: RestoreUseCaseConfig;
    private readonly logger: Logger;
    private readonly tmux: TmuxClient;

    constructor(config: Partial<RestoreUseCaseConfig> = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
        this.logger = this.config.logger ?? createLogger("restore-usecase");
        this.tmux = new TmuxClient(this.logger);
    }

    /**
     * Executes the restore process.
     * Finds the last valid save, validates it, and hands it off to tmux-resurrect.
     */
    async execute(): Promise<boolean> {
        this.logger.info("Starting restore phase");

        try {
            // 1. Find the target file through the 'last' symlink
            const lastLinkPath = path.join(this.config.resurrectDir, "last");

            if (!fs.existsSync(lastLinkPath)) {
                this.logger.warn("No 'last' symlink found, cannot restore.");
                return false;
            }

            const targetFile = fs.readlinkSync(lastLinkPath);
            const targetPath = path.resolve(this.config.resurrectDir, targetFile);

            if (!fs.existsSync(targetPath)) {
                this.logger.error("Symlink points to non-existent file", { targetPath });
                return false;
            }

            // 2. Validate the file content
            const content = fs.readFileSync(targetPath, "utf-8");
            const validation = validateSaveContent(content);

            if (!validation.valid) {
                this.logger.error("Save file is invalid, aborting restore", {
                    errors: validation.errors,
                    targetPath
                });

                // TODO: Could attempt to find previous valid .txt files in dir
                return false;
            }

            this.logger.info("Save file passed validation", {
                sessionCount: validation.sessionCount,
                windowCount: validation.windowCount,
                paneCount: validation.paneCount
            });

            // 3. Clear old resurrect locks that might prevent restore
            try {
                if (fs.existsSync("/tmp/tmux_save.lock")) {
                    fs.unlinkSync("/tmp/tmux_save.lock");
                }
            } catch (err) {
                this.logger.debug("Failed to clear old save lock", { error: String(err) });
            }

            // 4. Call tmux-resurrect restore.sh
            const restoreScript = path.join(this.config.pluginDir, "scripts/restore.sh");
            if (!fs.existsSync(restoreScript)) {
                this.logger.error("tmux-resurrect restore.sh not found", { restoreScript });
                return false;
            }

            // 4a. Acquire the save-exclusive lock BEFORE restore.
            // This suppresses all Guardian save hooks during the restore window.
            // Without this, the after-new-window hook fires as restore.sh creates windows,
            // capturing intermediate state with default names ("fish") BEFORE
            // restore_window_properties() renames them to the correct saved names.
            const saveLock = await acquireLock("save-exclusive", {
                timeoutSeconds: 30,
                logger: this.logger,
            });

            if (!saveLock) {
                this.logger.warn("Failed to acquire save-exclusive lock before restore. Hook storm may corrupt window names.");
            } else {
                this.logger.info("Save-exclusive lock acquired. Hook saves suppressed during restore.");
            }

            try {
                this.logger.info("Invoking resurrect restore script");

                // Re-resolve the tmux socket path to ensure background restore scripts target the right server
                const socketPath = await this.tmux.exec(["display-message", "-p", "#{socket_path}"]);

                const proc = Bun.spawn([restoreScript], {
                    stdout: "pipe",
                    stderr: "pipe",
                    env: {
                        ...process.env,
                        TMUX: socketPath,
                    }
                });

                const exitCode = await proc.exited;
                const stdout = await new Response(proc.stdout).text();
                const stderr = await new Response(proc.stderr).text();

                if (exitCode !== 0) {
                    this.logger.error("tmux-resurrect restore.sh failed", { exitCode, stdout: stdout.trim(), stderr: stderr.trim() });
                    return false;
                }

                this.logger.info("resurrect restore script completed", { stdout: stdout.trim(), stderr: stderr.trim() });
            } finally {
                // Release the lock AFTER restore completes (window names are now set correctly)
                if (saveLock) {
                    await saveLock.release();
                    this.logger.info("Save-exclusive lock released. Hook saves resumed.");
                }
            }

            // 5. Cleanup dummy session if needed
            const sessionCount = await this.tmux.sessionCount();
            if (sessionCount > 1) {
                if (await this.tmux.hasSession("systemd-init")) {
                    this.logger.info("Found user sessions, killing dummy systemd-init session");
                    await this.tmux.killSession("systemd-init");
                }
            } else {
                this.logger.info("No user sessions restored, leaving systemd-init alive");
            }

            return true;

        } catch (err) {
            this.logger.error("Fatal error during restore", { error: String(err) });
            return false;
        }
    }
}
