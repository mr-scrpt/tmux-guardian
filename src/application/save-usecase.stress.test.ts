import { expect, test, describe, spyOn, afterEach } from "bun:test";
import { SaveUseCase } from "./save-usecase";
import { TmuxCollector } from "../infrastructure/tmux-collector";
import fs from "fs";
import path from "path";
import os from "os";

describe("SaveUseCase Stress Test (Hook Storms)", () => {
    // We create a temporary directory for resurrect saves
    const testDir = fs.mkdtempSync(path.join(os.tmpdir(), "tmux-stress-"));
    const pendingFlagPath = path.join(testDir, "save.pending");

    afterEach(() => {
        // Cleanup after each test
        if (fs.existsSync(testDir)) {
            fs.rmSync(testDir, { recursive: true, force: true });
        }
        // In case locks get left behind
        const lockPath = "/tmp/tmux-guardian-save-exclusive.lock";
        if (fs.existsSync(lockPath)) {
            try { fs.unlinkSync(lockPath); } catch { }
        }
    });

    test("handles 50 concurrent save triggers without race conditions", async () => {
        // Setup the directory fresh
        fs.mkdirSync(testDir, { recursive: true });

        // Mock the collector to avoid hitting real tmux
        // It simply returns a dummy string after a small delay to simulate work
        const mockCollectAndSerialize = spyOn(TmuxCollector.prototype, "collectAndSerialize")
            .mockImplementation(async () => {
                await Bun.sleep(10); // simulate 10ms of tmux reading
                return "mock_tmux_file_content";
            });

        const useCase = new SaveUseCase({
            resurrectDir: testDir,
            pendingFlagPath: pendingFlagPath,
            debounceMs: 100, // Short debounce for testing
        });

        let workerRunning = false;
        const mockSpawn = spyOn(useCase as any, "spawnWorker").mockImplementation(() => {
            if (!workerRunning) {
                workerRunning = true;
                // Run in background
                useCase.runWorker().catch(console.error);
            }
        });

        // Simulating a hook storm: 50 hooks firing essentially at the exact same time
        const numHooks = 50;
        const triggerPromises = Array.from({ length: numHooks }).map((_, i) =>
            useCase.triggerSave(`hook-${i}`)
        );

        // Wait for all triggerSave functions to return (non-blocking)
        await Promise.all(triggerPromises);

        // Now we must wait for the detached worker(s) to finish their job
        // Since debounce is 100ms and work is 10ms, 500ms should be plenty
        // We poll the directory until a file appears or we timeout
        let saveFiles: string[] = [];
        const startTime = Date.now();

        while (Date.now() - startTime < 1500) {
            saveFiles = fs.readdirSync(testDir).filter(f => f.startsWith("tmux_resurrect_"));
            if (saveFiles.length > 0) {
                // Wait another 300ms just to ensure no MORE files appear
                await Bun.sleep(300);
                saveFiles = fs.readdirSync(testDir).filter(f => f.startsWith("tmux_resurrect_"));
                break;
            }
            await Bun.sleep(50);
        }

        // Verification

        // 1. Debouncing should ensure ONLY ONE (or very few, but definitely not 50) save files were created.
        // Ideally 1, but depending on event loop scheduling, maybe 2 if the storm was spread out.
        expect(saveFiles.length).toBeGreaterThan(0);
        expect(saveFiles.length).toBeLessThan(3);

        // 2. The pending flag should be consumed
        expect(fs.existsSync(pendingFlagPath)).toBe(false);

        // 3. The file should have content
        const savedContent = fs.readFileSync(path.join(testDir, saveFiles[0] as string), "utf8");
        expect(savedContent).toBe("mock_tmux_file_content");

        // 4. The symlink should exist and point to the right file
        const lastLinkPath = path.join(testDir, "last");
        expect(fs.existsSync(lastLinkPath)).toBe(true);
        expect(fs.readlinkSync(lastLinkPath)).toBe(saveFiles[saveFiles.length - 1] as string);

        // Cleanup spy
        mockCollectAndSerialize.mockRestore();
    });
});
