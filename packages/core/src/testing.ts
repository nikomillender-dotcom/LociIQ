/**
 * Shared conformance suite for StorageAdapter implementations.
 *
 * Every platform adapter (memory, Dexie/web, better-sqlite3/desktop,
 * expo-sqlite/mobile) runs this same suite so storage behavior is identical
 * across platforms. Import from test files only — this module pulls in vitest.
 *
 * Usage:
 *   storageAdapterConformanceTests("DexieStorageAdapter", () => makeFreshAdapter());
 */
import { describe, it, expect, beforeEach } from "vitest";
import type { Card, Deck, Note, ReviewLog } from "./models";
import { DEFAULT_DECK_CONFIG, BUILTIN_NOTE_TYPE_IDS } from "./models";
import type { StorageAdapter } from "./storage";

// --- Fixture helpers (exported for adapter-specific tests too) ---

export function makeDeck(overrides: Partial<Deck> = {}): Deck {
  return {
    id: crypto.randomUUID(),
    name: "Test Deck",
    createdAt: Date.now(),
    config: { ...DEFAULT_DECK_CONFIG },
    ...overrides,
  };
}

export function makeNote(deckId: string, overrides: Partial<Note> = {}): Note {
  return {
    id: crypto.randomUUID(),
    deckId,
    noteTypeId: BUILTIN_NOTE_TYPE_IDS.BASIC,
    fields: { Front: "term", Back: "definition" },
    tags: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...overrides,
  };
}

export function makeCard(
  deckId: string,
  noteId: string,
  overrides: Partial<Card> = {}
): Card {
  return {
    id: crypto.randomUUID(),
    noteId,
    deckId,
    templateIndex: 0,
    due: Date.now(),
    stability: 0,
    difficulty: 0,
    elapsedDays: 0,
    scheduledDays: 0,
    reps: 0,
    lapses: 0,
    learningSteps: 0,
    state: "new",
    ...overrides,
  };
}

export function makeReviewLog(cardId: string, overrides: Partial<ReviewLog> = {}): ReviewLog {
  return {
    id: crypto.randomUUID(),
    cardId,
    rating: 3,
    state: "review",
    due: Date.now(),
    stability: 1,
    difficulty: 5,
    elapsedDays: 0,
    lastElapsedDays: 0,
    scheduledDays: 1,
    review: Date.now(),
    ...overrides,
  };
}

// --- The conformance suite ---

export function storageAdapterConformanceTests(
  name: string,
  makeAdapter: () => StorageAdapter | Promise<StorageAdapter>
): void {
  describe(`${name} — StorageAdapter conformance`, () => {
    let adapter: StorageAdapter;

    beforeEach(async () => {
      adapter = await makeAdapter();
    });

    describe("decks", () => {
      it("saves and retrieves a deck", async () => {
        const deck = makeDeck({ name: "Spanish" });
        await adapter.saveDeck(deck);
        const loaded = await adapter.getDeck(deck.id);
        expect(loaded).toEqual(deck);
      });

      it("returns null for a missing deck", async () => {
        expect(await adapter.getDeck("nonexistent")).toBeNull();
      });

      it("lists all decks", async () => {
        const a = makeDeck({ name: "A" });
        const b = makeDeck({ name: "B" });
        await adapter.saveDeck(a);
        await adapter.saveDeck(b);
        const decks = await adapter.listDecks();
        expect(decks).toHaveLength(2);
        expect(decks.map((d) => d.name).sort()).toEqual(["A", "B"]);
      });

      it("overwrites a deck on re-save (upsert)", async () => {
        const deck = makeDeck({ name: "Before" });
        await adapter.saveDeck(deck);
        await adapter.saveDeck({ ...deck, name: "After" });
        expect((await adapter.getDeck(deck.id))?.name).toBe("After");
        expect(await adapter.listDecks()).toHaveLength(1);
      });

      it("deletes a deck", async () => {
        const deck = makeDeck();
        await adapter.saveDeck(deck);
        await adapter.deleteDeck(deck.id);
        expect(await adapter.getDeck(deck.id)).toBeNull();
      });

      it("deleting a deck cascades to its notes, cards, and review logs", async () => {
        const deck = makeDeck();
        await adapter.saveDeck(deck);
        const note = makeNote(deck.id);
        await adapter.saveNote(note);
        const card = makeCard(deck.id, note.id);
        await adapter.saveCard(card);
        await adapter.saveReviewLog(makeReviewLog(card.id));

        await adapter.deleteDeck(deck.id);

        expect(await adapter.getNote(note.id)).toBeNull();
        expect(await adapter.getCard(card.id)).toBeNull();
        expect(await adapter.getReviewLogs(card.id)).toHaveLength(0);
      });
    });

    describe("notes", () => {
      let deck: Deck;

      beforeEach(async () => {
        deck = makeDeck();
        await adapter.saveDeck(deck);
      });

      it("saves and retrieves a note", async () => {
        const note = makeNote(deck.id, { fields: { Front: "apple", Back: "manzana" } });
        await adapter.saveNote(note);
        expect(await adapter.getNote(note.id)).toEqual(note);
      });

      it("returns null for a missing note", async () => {
        expect(await adapter.getNote("nonexistent")).toBeNull();
      });

      it("lists notes filtered by deck", async () => {
        const otherDeck = makeDeck();
        await adapter.saveDeck(otherDeck);
        await adapter.saveNote(makeNote(deck.id));
        await adapter.saveNote(makeNote(deck.id));
        await adapter.saveNote(makeNote(otherDeck.id));
        expect(await adapter.listNotes(deck.id)).toHaveLength(2);
        expect(await adapter.listNotes(otherDeck.id)).toHaveLength(1);
      });

      it("deleting a note cascades to its cards and their review logs", async () => {
        const note = makeNote(deck.id);
        await adapter.saveNote(note);
        const card = makeCard(deck.id, note.id);
        await adapter.saveCard(card);
        await adapter.saveReviewLog(makeReviewLog(card.id));

        await adapter.deleteNote(note.id);

        expect(await adapter.getNote(note.id)).toBeNull();
        expect(await adapter.getCard(card.id)).toBeNull();
        expect(await adapter.getReviewLogs(card.id)).toHaveLength(0);
      });
    });

    describe("cards", () => {
      let deck: Deck;
      let note: Note;

      beforeEach(async () => {
        deck = makeDeck();
        await adapter.saveDeck(deck);
        note = makeNote(deck.id);
        await adapter.saveNote(note);
      });

      it("saves and retrieves a card", async () => {
        const card = makeCard(deck.id, note.id);
        await adapter.saveCard(card);
        expect(await adapter.getCard(card.id)).toEqual(card);
      });

      it("returns null for a missing card", async () => {
        expect(await adapter.getCard("nonexistent")).toBeNull();
      });

      it("lists cards filtered by deck", async () => {
        await adapter.saveCard(makeCard(deck.id, note.id));
        await adapter.saveCard(makeCard(deck.id, note.id, { templateIndex: 1 }));
        expect(await adapter.listCards(deck.id)).toHaveLength(2);
        expect(await adapter.listCards("other-deck")).toHaveLength(0);
      });

      it("getDueCards returns only cards due now or earlier, sorted ascending", async () => {
        const now = Date.now();
        const oldest = makeCard(deck.id, note.id, { due: now - 100_000 });
        const recent = makeCard(deck.id, note.id, { due: now - 1_000 });
        const future = makeCard(deck.id, note.id, { due: now + 86_400_000 });
        // Save out of order to make sure ordering comes from the query
        await adapter.saveCard(recent);
        await adapter.saveCard(future);
        await adapter.saveCard(oldest);

        const due = await adapter.getDueCards(deck.id);
        expect(due.map((c) => c.id)).toEqual([oldest.id, recent.id]);
      });

      it("getDueCards respects the limit", async () => {
        const now = Date.now();
        for (let i = 0; i < 5; i++) {
          await adapter.saveCard(makeCard(deck.id, note.id, { due: now - i * 1000 - 1000 }));
        }
        expect(await adapter.getDueCards(deck.id, 3)).toHaveLength(3);
      });

      it("getDueCards is scoped to the deck", async () => {
        const otherDeck = makeDeck();
        await adapter.saveDeck(otherDeck);
        const otherNote = makeNote(otherDeck.id);
        await adapter.saveNote(otherNote);
        await adapter.saveCard(makeCard(deck.id, note.id, { due: Date.now() - 1000 }));
        await adapter.saveCard(makeCard(otherDeck.id, otherNote.id, { due: Date.now() - 1000 }));

        expect(await adapter.getDueCards(deck.id)).toHaveLength(1);
      });

      it("updates card scheduling fields on re-save", async () => {
        const card = makeCard(deck.id, note.id, { state: "new", reps: 0 });
        await adapter.saveCard(card);
        await adapter.saveCard({ ...card, state: "review", reps: 1, due: Date.now() + 1000 });
        const loaded = await adapter.getCard(card.id);
        expect(loaded?.state).toBe("review");
        expect(loaded?.reps).toBe(1);
      });
    });

    describe("review logs", () => {
      let deck: Deck;
      let card: Card;

      beforeEach(async () => {
        deck = makeDeck();
        await adapter.saveDeck(deck);
        const note = makeNote(deck.id);
        await adapter.saveNote(note);
        card = makeCard(deck.id, note.id);
        await adapter.saveCard(card);
      });

      it("saves and retrieves review logs sorted by review time ascending", async () => {
        const now = Date.now();
        const second = makeReviewLog(card.id, { review: now - 1_000 });
        const first = makeReviewLog(card.id, { review: now - 100_000 });
        await adapter.saveReviewLog(second);
        await adapter.saveReviewLog(first);

        const logs = await adapter.getReviewLogs(card.id);
        expect(logs.map((l) => l.id)).toEqual([first.id, second.id]);
      });

      it("scopes logs to the card", async () => {
        await adapter.saveReviewLog(makeReviewLog(card.id));
        expect(await adapter.getReviewLogs("other-card")).toHaveLength(0);
      });
    });

    describe("import / export", () => {
      it("round-trips a deck through export and import", async () => {
        const deck = makeDeck({ name: "Round Trip" });
        await adapter.saveDeck(deck);
        const note = makeNote(deck.id);
        await adapter.saveNote(note);
        const card = makeCard(deck.id, note.id, { due: Date.now() - 1000, state: "review" });
        await adapter.saveCard(card);
        const log = makeReviewLog(card.id);
        await adapter.saveReviewLog(log);

        const exported = await adapter.exportDeck(deck.id);
        expect(exported.version).toBe(1);
        expect(exported.deck).toEqual(deck);
        expect(exported.notes).toEqual([note]);
        expect(exported.cards).toEqual([card]);
        expect(exported.reviewLogs).toEqual([log]);
        expect(exported.noteType.id).toBe(note.noteTypeId);

        // Delete everything, re-import, verify it's all back
        await adapter.deleteDeck(deck.id);
        await adapter.importDeck(exported);

        expect(await adapter.getDeck(deck.id)).toEqual(deck);
        expect(await adapter.getNote(note.id)).toEqual(note);
        expect(await adapter.getCard(card.id)).toEqual(card);
        expect(await adapter.getReviewLogs(card.id)).toEqual([log]);
      });

      it("exportDeck rejects for a missing deck", async () => {
        await expect(adapter.exportDeck("nonexistent")).rejects.toThrow();
      });
    });
  });
}
