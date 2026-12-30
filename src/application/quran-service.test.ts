import { describe, expect, it } from "vitest";
import { normalizeQuranSearchText } from "../domain/quran";

describe("Quran service query contract", () => {
  it("uses normalized Arabic search keys while preserving the original surface form", () => {
    const canonical = "وَالشَّمْسِ وَضُحَاهَا";
    expect(normalizeQuranSearchText(canonical)).toBe("والشمس وضحاها");
    expect(canonical).toBe("وَالشَّمْسِ وَضُحَاهَا");
  });
});
