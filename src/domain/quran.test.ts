import { describe, expect, it } from "vitest";
import { normalizeQuranSearchText } from "./quran";

describe("Quran search normalization", () => {
  it("normalizes search keys without modifying canonical verse text", () => {
    expect(normalizeQuranSearchText("ٱلرَّحْمَٰنِ")).toBe("الرحمن");
    expect(normalizeQuranSearchText("الصَّلَاة")).toBe("الصلاه");
  });
});
