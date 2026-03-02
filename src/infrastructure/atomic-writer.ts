/**
 * Atomic File Writer — Infrastructure Layer
 *
 * Guarantees that the target file is either fully old or fully new content.
 * Never leaves partial/corrupted files.
 *
 * Algorithm:
 * 1. Write content to temp file (same directory as target)
 * 2. fsync() the temp file to flush to disk
 * 3. rename() temp → target (atomic on same filesystem, POSIX guarantee)
 * 4. Cleanup temp file on error
 */

import { createLogger, type Logger } from "./logger";

export interface AtomicWriteOptions {
    /** Logger instance */
    logger?: Logger;
    /** Create parent directories if they don't exist */
    mkdirp?: boolean;
}

export interface AtomicWriteResult {
    /** Path of the written file */
    filePath: string;
    /** Size in bytes */
    fileSize: number;
    /** Duration of the write operation in ms */
    durationMs: number;
}

/**
 * Atomically write content to a file.
 *
 * Uses write-to-temp → fsync → rename pattern.
 * The target file will never be in a partial state.
 *
 * @param targetPath - Destination file path
 * @param content - Content to write
 * @param options - Write options
 *
 * @example
 * await atomicWrite("/home/mr/.local/share/tmux/resurrect/save.txt", saveContent);
 */
export async function atomicWrite(
    targetPath: string,
    content: string,
    options: AtomicWriteOptions = {},
): Promise<AtomicWriteResult> {
    const { logger = createLogger("atomic-writer"), mkdirp = true } = options;
    const fs = require("fs");
    const path = require("path");
    const startTime = performance.now();

    const dir = path.dirname(targetPath);
    const tempPath = `${targetPath}.tmp.${process.pid}`;

    try {
        // Ensure parent directory exists
        if (mkdirp) {
            fs.mkdirSync(dir, { recursive: true });
        }

        // Step 1: Write to temp file
        const fd = fs.openSync(tempPath, "w", 0o644);
        try {
            fs.writeSync(fd, content);

            // Step 2: fsync to flush to disk
            fs.fsyncSync(fd);
        } finally {
            fs.closeSync(fd);
        }

        // Step 3: Atomic rename (same filesystem guarantees atomicity)
        fs.renameSync(tempPath, targetPath);

        const fileSize = Buffer.byteLength(content, "utf-8");
        const durationMs = Math.round(performance.now() - startTime);

        logger.debug("Atomic write complete", {
            targetPath,
            fileSize,
            durationMs,
        });

        return { filePath: targetPath, fileSize, durationMs };
    } catch (err) {
        // Step 4: Cleanup temp file on error
        try {
            fs.unlinkSync(tempPath);
        } catch {
            // Temp file might not exist yet — that's fine
        }

        logger.error("Atomic write failed", {
            targetPath,
            error: String(err),
        });

        throw err;
    }
}

/**
 * Atomically update a symlink to point to a new target.
 *
 * Uses create-temp-symlink → rename pattern for atomicity.
 *
 * @param linkPath - Path of the symlink
 * @param targetName - Name the symlink should point to (relative)
 */
export async function atomicSymlink(
    linkPath: string,
    targetName: string,
    options: AtomicWriteOptions = {},
): Promise<void> {
    const { logger = createLogger("atomic-writer") } = options;
    const fs = require("fs");

    const tempLink = `${linkPath}.tmp.${process.pid}`;

    try {
        // Remove temp symlink if leftover
        try {
            fs.unlinkSync(tempLink);
        } catch {
            /* doesn't exist — fine */
        }

        // Create new symlink at temp path
        fs.symlinkSync(targetName, tempLink);

        // Atomic rename over original
        fs.renameSync(tempLink, linkPath);

        logger.debug("Atomic symlink updated", { linkPath, targetName });
    } catch (err) {
        try {
            fs.unlinkSync(tempLink);
        } catch {
            /* cleanup */
        }
        logger.error("Atomic symlink failed", {
            linkPath,
            targetName,
            error: String(err),
        });
        throw err;
    }
}
