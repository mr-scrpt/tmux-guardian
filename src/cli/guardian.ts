#!/usr/bin/env bun
/**
 * Guardian CLI Entry Point
 *
 * Replaces old `tmanager` bash script. 
 * Managed directly by systemd `tmux.service` for ExecStartPost and ExecStop.
 *
 * Usage:
 *   bun run src/cli/guardian.ts start
 *   bun run src/cli/guardian.ts stop
 */

import { LifecycleService } from "../application/lifecycle";
import { createLogger } from "../infrastructure/logger";

const logger = createLogger("guardian-cli");

async function main() {
    const action = process.argv[2];

    if (action !== "start" && action !== "stop") {
        console.error("Usage: guardian.ts <start|stop>");
        process.exit(1);
    }

    const lifecycle = new LifecycleService(logger);

    try {
        if (action === "start") {
            await lifecycle.handleStart();
        } else if (action === "stop") {
            await lifecycle.handleStop();
        }

        process.exit(0);
    } catch (err) {
        logger.error("Fatal error running guardian", { action, error: String(err) });
        process.exit(1);
    }
}

main();
