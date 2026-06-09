import type { Note } from "./models";

export interface PlacedWord {
  word: string;
  clue: string;
  row: number;
  col: number;
  direction: "across" | "down";
}

export interface CrosswordPuzzle {
  grid: (string | null)[][];
  placed: PlacedWord[];
  size: number;
}

export const MIN_CROSSWORD_WORDS = 8;
const GRID_SIZE = 21;

/**
 * Filter notes to those eligible for crossword placement:
 * single words or hyphenated phrases, 4–15 letters, no special characters.
 */
export function crosswordEligibleTerms(notes: Note[]): Note[] {
  return notes.filter((n) => {
    const term = n.fields["Front"]?.replace(/\s/g, "").toUpperCase() ?? "";
    return /^[A-Z]+$/.test(term) && term.length >= 4 && term.length <= 15;
  });
}

// TODO (Phase 3): implement CSP backtracker with 3-second timeout
export function generateCrossword(notes: Note[]): CrosswordPuzzle | null {
  const eligible = crosswordEligibleTerms(notes);
  if (eligible.length < MIN_CROSSWORD_WORDS) return null;

  // Stub — real algorithm implemented in Phase 3
  throw new Error("generateCrossword: not yet implemented");
}

/** Returns how many more eligible terms are needed to unlock the crossword. */
export function crosswordShortfall(notes: Note[]): number {
  const count = crosswordEligibleTerms(notes).length;
  return Math.max(0, MIN_CROSSWORD_WORDS - count);
}

export { GRID_SIZE };
