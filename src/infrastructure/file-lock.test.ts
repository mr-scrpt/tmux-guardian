import { expect, test, describe } from "bun:test";
import { acquireLock, withLock, isLocked } from "./file-lock";

describe("File Lock", () => {
  test("acquires and releases non-blocking lock", async () => {
    const lock = await acquireLock("test-basic", { timeoutSeconds: 0 });
    expect(lock).not.toBeNull();
    expect(lock!.held).toBe(true);
    
    // Should fail to acquire same lock
    const lock2 = await acquireLock("test-basic", { timeoutSeconds: 0 });
    expect(lock2).toBeNull();
    
    await lock!.release();
    expect(lock!.held).toBe(false);
    
    // Should now succeed
    const lock3 = await acquireLock("test-basic", { timeoutSeconds: 0 });
    expect(lock3).not.toBeNull();
    await lock3!.release();
  });

  test("withLock helper works", async () => {
    let executed = false;
    
    await withLock("test-helper", async () => {
      executed = true;
      // Should be locked inside
      expect(await isLocked("test-helper")).toBe(true);
    });
    
    expect(executed).toBe(true);
    // Should be unlocked outside
    expect(await isLocked("test-helper")).toBe(false);
  });
});
