import { describe, expect, it } from "vitest";
import { normalizeQuranPatternText, normalizeQuranSearchText } from "./quran";

describe("Quran search normalization", () => {
  it("preserves orthographic distinctions in pattern keys", () => {
    expect(normalizeQuranPatternText("أَمَّا ٱلرَّحْمَٰنُ")).toBe("أما ٱلرحمن");
    expect(normalizeQuranPatternText("رَحْمَةٌ")).toBe("رحمة");
  });

  it("normalizes search keys without modifying canonical verse text", () => {
    expect(normalizeQuranSearchText("ٱلرَّحْمَٰنِ")).toBe("الرحمن");
    expect(normalizeQuranSearchText("الصَّلَاة")).toBe("الصلاه");
  });
});
