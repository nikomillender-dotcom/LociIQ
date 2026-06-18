import type { Deck } from "./models";

// Build parentId → childIds once for subtree walks.
function childrenIndex(decks: Deck[]): Map<string, string[]> {
  const index = new Map<string, string[]>();
  for (const d of decks) {
    if (d.parentDeckId) {
      const arr = index.get(d.parentDeckId);
      if (arr) arr.push(d.id);
      else index.set(d.parentDeckId, [d.id]);
    }
  }
  return index;
}

/**
 * All descendant deck ids of `deckId` (children, grandchildren, …), EXCLUDING
 * `deckId` itself. Cycle-safe. Used for Anki-style count rollup (a parent's
 * due/new counts aggregate its whole subtree) — callers prepend deckId when
 * they want the full subtree including the deck.
 */
export function getDescendantDeckIds(decks: Deck[], deckId: string): string[] {
  const children = childrenIndex(decks);
  const result: string[] = [];
  const seen = new Set<string>();
  const stack = [...(children.get(deckId) ?? [])];
  while (stack.length > 0) {
    const id = stack.pop() as string;
    if (seen.has(id)) continue; // guard against malformed cyclic parent links
    seen.add(id);
    result.push(id);
    stack.push(...(children.get(id) ?? []));
  }
  return result;
}

/**
 * True if `maybeDescendant` is `ancestor` itself or anywhere in its subtree.
 * The deck-form parent picker uses this to forbid re-parenting a deck under
 * itself or one of its descendants (which would create a cycle).
 */
export function isDescendant(decks: Deck[], maybeDescendant: string, ancestor: string): boolean {
  if (maybeDescendant === ancestor) return true;
  return getDescendantDeckIds(decks, ancestor).includes(maybeDescendant);
}
