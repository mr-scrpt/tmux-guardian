#!/usr/bin/env bun
/**
 * Hook Entry Point — CLI Layer
 *
 * Fired by tmux on various events (window-linked, pane-exited, etc).
 * Must exit as quickly as possible (<50ms) to avoid blocking the user.
 *
 * Usage: bun run src/cli/save-hook.ts [event-name]
 */

import { SaveUseCase } from "../application/save-usecase";

async function main() {
    const eventName = process.argv[2] ?? "unknown-event";

    // Initialize use case (no complex DI needed here to keep startup fast)
    const useCase = new SaveUseCase();

    // Trigger save asynchronously (spawns detached worker if needed)
    await useCase.triggerSave(eventName);

    // Exit immediately
    process.exit(0);
}

main().catch(() => process.exit(1));
