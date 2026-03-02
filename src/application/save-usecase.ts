/**
 * Save Use Case — Application Layer
 *
 * Orchestrates the tmux save process with Hook Storm protection.
 * Uses a detached background worker pattern to prevent blocking tmux.
 *
 * Mechanism:
 * 1. Hook fires -> touches .pending file -> tries to spawn worker.
 * 2. Worker runs -> takes exclusive lock -> checks .pending -> saves if exists.
 */

import { createLogger, type Logger } from "../infrastructure/logger";
import { acquireLock, withLock, isLocked } from "../infrastructure/file-lock";
import { atomicWrite, atomicSymlink } from "../infrastructure/atomic-writer";
import { TmuxCollector } from "../infrastructure/tmux-collector";

const fs = require("fs");
const path = require("path");

export interface SaveUseCaseConfig {
    /** Directory to store resurrect save files */
    resurrectDir: string;
    /** File path for the pending flag */
    pendingFlagPath: string;
    /** Debounce wait time in milliseconds */
    debounceMs: number;
    /** Logger instance */
    logger?: Logger;
}

const DEFAULT_CONFIG: SaveUseCaseConfig = {
    resurrectDir: path.join(
        process.env["HOME"] || "",
        ".local/share/tmux/resurrect",
    ),
    pendingFlagPath: "/tmp/tmux-guardian-save.pending",
    debounceMs: 300, // wait 300ms to collect rapid events before saving
};

export class SaveUseCase {
    private readonly config: SaveUseCaseConfig;
    private readonly logger: Logger;

    constructor(config: Partial<SaveUseCaseConfig> = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
        this.logger = this.config.logger ?? createLogger("save-usecase");
    }

    /**
     * Called by tmux hooks (`save-hook.ts`).
     * Marks a save as pending and spawns the background worker if not already running.
     * Returns immediately (non-blocking).
     */
    async triggerSave(reason: string = "unknown"): Promise<void> {
        const startTime = performance.now();

        // 1. Mark save as pending (touch file)
        try {
            fs.writeFileSync(this.config.pendingFlagPath, Date.now().toString());
        } catch (err) {
            this.logger.error("Failed to write pending flag", { error: String(err) });
            return;
        }

        // 2. Try to spawn background worker
        // We use a separate lock name for checking worker status vs the actual save lock
        const workerRunning = await isLocked("save-worker-active");

        if (!workerRunning) {
            this.logger.debug("Spawning background worker", { reason });
            this.spawnWorker();
        } else {
            this.logger.debug("Worker already running, save queued", { reason });
        }

        const durationMs = Math.round(performance.now() - startTime);
        if (durationMs > 50) {
            this.logger.warn("Hook execution took too long", { durationMs });
        }
    }

    /**
     * Spawns the background worker as a detached process.
     */
    private spawnWorker(): void {
        const workerScript = path.join(__dirname, "../cli/save-worker.ts");

        // Spawn detached
        // Bun.spawn options: detached = true prevents parent from waiting
        try {
            const proc = Bun.spawn(["bun", "run", workerScript], {
                // detached not explicitly supported in Bun's typed options the same way as Node,
                // but replacing stdio and not awaiting exited handles it nicely.
                stdin: "ignore",
                stdout: "ignore",
                stderr: "ignore",
            });
            proc.unref(); // don't keep parent event loop alive
        } catch (err) {
            this.logger.error("Failed to spawn worker", { error: String(err) });
        }
    }

    /**
     * Main loop for the background worker (`save-worker.ts`).
     * Continuously checks for pending saves until the queue is empty.
     */
    async runWorker(): Promise<void> {
        this.logger.debug("Worker started");

        // Take the active lock to signal we are running
        await withLock("save-worker-active", async () => {
            let loopCount = 0;

            while (true) {
                loopCount++;
                if (loopCount > 100) {
                    this.logger.warn("Worker loop limit reached, restarting");
                    break; // safety net
                }

                // Take the exclusive save lock (serializes overlapping workers if any sneaked in)
                const didSave = await withLock("save-exclusive", async () => {
                    // Check if pending flag exists
                    if (!fs.existsSync(this.config.pendingFlagPath)) {
                        return false; // Nothing to do
                    }

                    // Consume the pending flag
                    try {
                        fs.unlinkSync(this.config.pendingFlagPath);
                    } catch {
                        return false; // File disappeared?
                    }

                    // We grabbed a pending save. Now we wait the debounce window.
                    // If more hooks fire during this wait, they will recreate the pending flag,
                    // which we will catch on the NEXT iteration of the while loop.
                    if (this.config.debounceMs > 0) {
                        await Bun.sleep(this.config.debounceMs);
                    }

                    // Perform the actual save
                    await this.performSave();
                    return true;
                });

                if (!didSave) {
                    // No more pending saves, exit worker
                    break;
                }
            }
        });

        this.logger.debug("Worker finished");
    }

    /**
     * Executes the actual data collection and file writing.
     */
    private async performSave(): Promise<void> {
        try {
            // 1. Collect data
            const collector = new TmuxCollector(undefined, this.logger);
            const content = await collector.collectAndSerialize();

            if (content.length < 100) {
                this.logger.warn("Collected state is suspiciously small. Server may be dead. Skipping background save.", {
                    contentSize: content.length,
                });
                return;
            }

            // 2. Generate filename (YYYYMMDDTHHMMSS format like resurrect)
            const now = new Date();
            const pad = (n: number) => n.toString().padStart(2, "0");
            const filename = `tmux_resurrect_${now.getFullYear()}${pad(
                now.getMonth() + 1,
            )}${pad(now.getDate())}T${pad(now.getHours())}${pad(
                now.getMinutes(),
            )}${pad(now.getSeconds())}.txt`;

            const targetPath = path.join(this.config.resurrectDir, filename);

            // 3. Write atomically
            const { fileSize, durationMs } = await atomicWrite(targetPath, content, {
                logger: this.logger,
                mkdirp: true,
            });

            // 4. Update symlink
            const lastLinkPath = path.join(this.config.resurrectDir, "last");
            await atomicSymlink(lastLinkPath, filename, { logger: this.logger });

            this.logger.info("Session saved successfully", {
                filename,
                fileSize,
                durationMs,
            });

            // Keep only last N saves to prevent disk fill?
            // Not requested yet, but standard resurrect behavior keeps 15.
            // Easiest to leave as a TODO or implement a simple prune later.

        } catch (err) {
            this.logger.error("Save failed", { error: String(err) });
        }
    }
}
