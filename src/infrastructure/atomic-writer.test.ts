import { expect, test, describe, beforeAll, afterAll } from "bun:test";
import { atomicWrite } from "./atomic-writer";
import { unlinkSync, mkdirSync, rmdirSync, readFileSync, existsSync } from "fs";

const TEST_DIR = "/tmp/tmux-guardian-test";

describe("Atomic Writer", () => {
    beforeAll(() => {
        try { mkdirSync(TEST_DIR, { recursive: true }); } catch { }
    });

    afterAll(() => {
        try { rmdirSync(TEST_DIR, { recursive: true }); } catch { }
    });

    test("writes file successfully", async () => {
        const target = `${TEST_DIR}/test1.txt`;
        const content = "Hello World\nAtomic Write\n";

        const result = await atomicWrite(target, content);

        expect(result.filePath).toBe(target);
        expect(result.fileSize).toBe(Buffer.byteLength(content));

        const read = readFileSync(target, "utf-8");
        expect(read).toBe(content);

        // cleanup
        try { unlinkSync(target); } catch { }
    });

    test("creates directories if missing", async () => {
        const target = `${TEST_DIR}/deep/dir/test2.txt`;
        const content = "Deep content";

        await atomicWrite(target, content, { mkdirp: true });

        expect(existsSync(target)).toBe(true);
        expect(readFileSync(target, "utf-8")).toBe(content);

        // cleanup
        try { unlinkSync(target); } catch { }
    });
});
