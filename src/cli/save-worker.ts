#!/usr/bin/env bun
/**
 * Save Worker Entry Point — CLI Layer
 *
 * Spawned as a detached process by save-hook.ts.
 * Runs in the background, debounces hooks, and performs the actual save.
 */

import { SaveUseCase } from "../application/save-usecase";
import { createLogger } from "../infrastructure/logger";

const logger = createLogger("save-worker");

async function main() {
    logger.debug("Worker process started", { pid: process.pid });

    const useCase = new SaveUseCase({ logger });

    try {
        await useCase.runWorker();
        logger.debug("Worker process exiting normally");
        process.exit(0);
    } catch (err) {
        logger.error("Worker process crashed", { error: String(err) });
        process.exit(1);
    }
}

main();
