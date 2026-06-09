import { describe, it, expect } from "vitest";
import {
  DEFAULT_DECK_CONFIG,
  BUILTIN_NOTE_TYPES,
  BUILTIN_NOTE_TYPE_IDS,
  MIN_CROSSWORD_WORDS,
  crosswordEligibleTerms,
  crosswordShortfall,
  getDueCards,
  initFSRSFields,
} from "../index";

describe("@lociiq/core smoke tests", () => {
  it("exports DEFAULT_DECK_CONFIG with correct defaults", () => {
    expect(DEFAULT_DECK_CONFIG.newCardsPerDay).toBe(20);
    expect(DEFAULT_DECK_CONFIG.reviewsPerDay).toBe(200);
    expect(DEFAULT_DECK_CONFIG.learningSteps).toEqual([1, 10]);
  });

  it("ships two built-in note types", () => {
    expect(BUILTIN_NOTE_TYPES).toHaveLength(2);
    expect(BUILTIN_NOTE_TYPES[0].id).toBe(BUILTIN_NOTE_TYPE_IDS.BASIC);
    expect(BUILTIN_NOTE_TYPES[1].id).toBe(BUILTIN_NOTE_TYPE_IDS.BASIC_REVERSED);
  });

  it("Basic note type generates one template, Reversed generates two", () => {
    const basic = BUILTIN_NOTE_TYPES.find((t) => t.id === BUILTIN_NOTE_TYPE_IDS.BASIC)!;
    const reversed = BUILTIN_NOTE_TYPES.find((t) => t.id === BUILTIN_NOTE_TYPE_IDS.BASIC_REVERSED)!;
    expect(basic.templates).toHaveLength(1);
    expect(reversed.templates).toHaveLength(2);
  });

  it("initFSRSFields returns a new card with state='new'", () => {
    const fields = initFSRSFields();
    expect(fields.state).toBe("new");
    expect(fields.reps).toBe(0);
    expect(fields.lapses).toBe(0);
  });

  it("getDueCards filters and sorts by due ascending", () => {
    const now = new Date("2026-01-10T12:00:00Z");
    const base = { noteId: "n1", deckId: "d1", templateIndex: 0, stability: 1, difficulty: 5, elapsedDays: 0, scheduledDays: 1, reps: 1, lapses: 0, learningSteps: 0, state: "review" as const };
    const cards = [
      { ...base, id: "c1", due: new Date("2026-01-09T00:00:00Z").getTime() },
      { ...base, id: "c2", due: new Date("2026-01-11T00:00:00Z").getTime() }, // not due yet
      { ...base, id: "c3", due: new Date("2026-01-08T00:00:00Z").getTime() },
    ];
    const due = getDueCards(cards, now);
    expect(due.map((c) => c.id)).toEqual(["c3", "c1"]);
  });

  it("crosswordEligibleTerms filters correctly", () => {
    const notes = [
      { id: "1", deckId: "d", noteTypeId: "t", fields: { Front: "APPLE", Back: "fruit" }, tags: [], createdAt: 0, updatedAt: 0 },
      { id: "2", deckId: "d", noteTypeId: "t", fields: { Front: "hi", Back: "greeting" }, tags: [], createdAt: 0, updatedAt: 0 }, // too short
      { id: "3", deckId: "d", noteTypeId: "t", fields: { Front: "hello world", Back: "greeting" }, tags: [], createdAt: 0, updatedAt: 0 }, // space stripped → helloworld (10) ✓ but has space
      { id: "4", deckId: "d", noteTypeId: "t", fields: { Front: "café", Back: "drink" }, tags: [], createdAt: 0, updatedAt: 0 }, // special char
    ];
    const eligible = crosswordEligibleTerms(notes);
    // "hello world" strips to "HELLOWORLD" (10 chars, all alpha) — eligible
    expect(eligible.map((n) => n.id)).toContain("1");
    expect(eligible.map((n) => n.id)).toContain("3");
    expect(eligible.map((n) => n.id)).not.toContain("2"); // too short
    expect(eligible.map((n) => n.id)).not.toContain("4"); // accent char
  });

  it("crosswordShortfall returns 0 when enough eligible terms", () => {
    const words = ["APPLE", "MANGO", "GRAPE", "LEMON", "PEACH", "BERRY", "MELON", "GUAVA"];
    const notes = words.map((word, i) => ({
      id: String(i),
      deckId: "d",
      noteTypeId: "t",
      fields: { Front: word, Back: "def" },
      tags: [],
      createdAt: 0,
      updatedAt: 0,
    }));
    expect(crosswordShortfall(notes)).toBe(0);
  });
});
