import { describe, expect, it } from "vitest";
import { normalizeQuranPatternText, normalizeQuranSearchText } from "./quran";

describe("Quran search normalization", () => {
  it("preserves orthographic distinctions in pattern keys", () => {
    expect(normalizeQuranPatternText("أَمَّا ٱلرَّحْمَٰنُ")).toBe("أَمَّا ٱلرَّحْمَٰنُ".replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/gu, ""));
    expect(normalizeQuranPatternText("رَحْمَةٌ")).toBe("رحمه");
  });

  it("normalizes search keys without modifying canonical verse text", () => {
    expect(normalizeQuranSearchText("ٱلرَّحْمَٰنِ")).toBe("الرحمن");
    expect(normalizeQuranSearchText("الصَّلَاة")).toBe("الصلاه");
  });
});
