import { describe, it, expect } from "vitest";
import { getDescendantDeckIds, isDescendant } from "../decks";
import { makeDeck } from "../testing";

// Spanish > Verbs > Irregular ; Spanish > Nouns ; French (sibling root)
function tree() {
  const spanish = makeDeck({ id: "spanish", name: "Spanish" });
  const verbs = makeDeck({ id: "verbs", name: "Verbs", parentDeckId: "spanish" });
  const irregular = makeDeck({ id: "irregular", name: "Irregular", parentDeckId: "verbs" });
  const nouns = makeDeck({ id: "nouns", name: "Nouns", parentDeckId: "spanish" });
  const french = makeDeck({ id: "french", name: "French" });
  return [spanish, verbs, irregular, nouns, french];
}

describe("getDescendantDeckIds", () => {
  it("returns the full subtree excluding the deck itself", () => {
    const ids = getDescendantDeckIds(tree(), "spanish").sort();
    expect(ids).toEqual(["irregular", "nouns", "verbs"]);
  });

  it("returns deeper descendants transitively", () => {
    expect(getDescendantDeckIds(tree(), "verbs")).toEqual(["irregular"]);
  });

  it("returns empty for a leaf deck", () => {
    expect(getDescendantDeckIds(tree(), "irregular")).toEqual([]);
    expect(getDescendantDeckIds(tree(), "french")).toEqual([]);
  });

  it("is cycle-safe against malformed parent links", () => {
    const a = makeDeck({ id: "a", parentDeckId: "b" });
    const b = makeDeck({ id: "b", parentDeckId: "a" });
    // Should terminate, not loop forever
    expect(getDescendantDeckIds([a, b], "a").sort()).toEqual(["a", "b"]);
  });
});

describe("isDescendant", () => {
  it("is true for the deck itself (forbid self-parenting)", () => {
    expect(isDescendant(tree(), "spanish", "spanish")).toBe(true);
  });

  it("is true for a deck within the subtree", () => {
    expect(isDescendant(tree(), "irregular", "spanish")).toBe(true);
  });

  it("is false for unrelated decks", () => {
    expect(isDescendant(tree(), "french", "spanish")).toBe(false);
    expect(isDescendant(tree(), "spanish", "verbs")).toBe(false);
  });
});
