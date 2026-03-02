import { expect, test, describe } from "bun:test";
import { validateSaveContent, isFileSizePlausible } from "./validator";

describe("Validator", () => {
  test("accepts valid resurrect file", () => {
    const validStr = `pane\tsession1\t1\t1\t\t1\tbash\t/home/user\t1\tbash\t:bash
window\tsession1\t1\tbash\t1\t*\t11b0,211x53,0,0,1\t:
state\tsession1\tsession1`;
    
    const result = validateSaveContent(validStr);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.sessionCount).toBe(1);
    expect(result.windowCount).toBe(1);
    expect(result.paneCount).toBe(1);
  });

  test("rejects empty file", () => {
    const result = validateSaveContent("");
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain("Empty file");
  });

  test("rejects file without state line", () => {
    const noStateStr = `pane\tsession1\t1\t1\t\t1\tbash\t/home/user\t1\tbash\t:bash
window\tsession1\t1\tbash\t1\t*\t11b0,211x53,0,0,1\t:`;

    const result = validateSaveContent(noStateStr);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes("No state line found"))).toBe(true);
  });

  test("rejects file with multiple state lines", () => {
    const multiStateStr = `pane\tsession1\t1\t1\t\t1\tbash\t/home/user\t1\tbash\t:bash
window\tsession1\t1\tbash\t1\t*\t11b0,211x53,0,0,1\t:
state\tsession1\tsession1
state\tsession1\tsession1`;

    const result = validateSaveContent(multiStateStr);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes("Multiple state lines found"))).toBe(true);
  });

  test("rejects pane lines with missing required fields", () => {
    const invalidPaneStr = `pane\tsession1\t1\t1\t\t1\tbash\t\t1\tbash\t:bash
window\tsession1\t1\tbash\t1\t*\t11b0,211x53,0,0,1\t:
state\tsession1\tsession1`;
    
    const result = validateSaveContent(invalidPaneStr);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes("empty directory path"))).toBe(true);
  });

  test("handles grouped sessions correctly", () => {
    const groupedStr = `grouped_session\tsession2\tsession1\t:\t:
pane\tsession1\t1\t1\t\t1\tbash\t/home/user\t1\tbash\t:bash
window\tsession1\t1\tbash\t1\t*\t11b0,211x53,0,0,1\t:
state\tsession1\tsession1`;
    
    const result = validateSaveContent(groupedStr);
    expect(result.valid).toBe(true);
  });
});

describe("isFileSizePlausible", () => {
  test("returns false for tiny files", () => {
    expect(isFileSizePlausible(0)).toBe(false);
    expect(isFileSizePlausible(50)).toBe(false);
  });
  
  test("returns true for plausible files", () => {
    expect(isFileSizePlausible(150)).toBe(true);
    expect(isFileSizePlausible(5000)).toBe(true);
  });
});
