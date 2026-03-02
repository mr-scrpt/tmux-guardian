import { expect, test, describe, beforeAll, afterAll } from "bun:test";
import { SaveUseCase } from "./save-usecase";
import { unlinkSync, existsSync } from "fs";

const PENDING_FILE = "/tmp/tmux-guardian-save-test.pending";

describe("SaveUseCase", () => {
  beforeAll(() => {
    try { unlinkSync(PENDING_FILE); } catch {}
  });

  afterAll(() => {
    try { unlinkSync(PENDING_FILE); } catch {}
  });

  test("triggerSave creates pending flag and is fast", async () => {
    const useCase = new SaveUseCase({
      pendingFlagPath: PENDING_FILE,
      debounceMs: 50 // small debounce for tests
    });
    
    const start = performance.now();
    await useCase.triggerSave("test-event");
    const duration = performance.now() - start;
    
    // Should be very fast (non-blocking) - on CI/local usually <10ms
    expect(duration).toBeLessThan(50);
    
    // Flag should exist
    expect(existsSync(PENDING_FILE)).toBe(true);
  });
});
