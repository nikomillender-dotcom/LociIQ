import type { Card, Deck, ExportedDeck, Note, ReviewLog } from "./models";
import { BUILTIN_NOTE_TYPES } from "./models";
import type { StorageAdapter } from "./storage";

/**
 * In-memory reference implementation of StorageAdapter.
 *
 * This is the behavioral spec for all platform adapters: the conformance
 * suite in testing.ts runs against this first, so any semantics encoded
 * here (cascade deletes, due-card ordering, log ordering) are the contract
 * the SQLite and Dexie adapters must match.
 *
 * Also useful directly: unit tests for UI/business logic can use it instead
 * of mocking storage.
 */
export class MemoryStorageAdapter implements StorageAdapter {
  private decks = new Map<string, Deck>();
  private notes = new Map<string, Note>();
  private cards = new Map<string, Card>();
  private reviewLogs = new Map<string, ReviewLog>();

  // --- Decks ---

  async getDeck(id: string): Promise<Deck | null> {
    return this.decks.get(id) ?? null;
  }

  async listDecks(): Promise<Deck[]> {
    return [...this.decks.values()];
  }

  async saveDeck(deck: Deck): Promise<void> {
    this.decks.set(deck.id, structuredClone(deck));
  }

  async deleteDeck(id: string): Promise<void> {
    // Cascade: a deck owns its notes, cards, and the cards' review logs.
    // Orphaned scheduling data is useless and would corrupt due-count queries.
    const cardIds = new Set(
      [...this.cards.values()].filter((c) => c.deckId === id).map((c) => c.id)
    );
    for (const [logId, log] of this.reviewLogs) {
      if (cardIds.has(log.cardId)) this.reviewLogs.delete(logId);
    }
    for (const cardId of cardIds) this.cards.delete(cardId);
    for (const [noteId, note] of this.notes) {
      if (note.deckId === id) this.notes.delete(noteId);
    }
    this.decks.delete(id);
  }

  // --- Notes ---

  async getNote(id: string): Promise<Note | null> {
    return this.notes.get(id) ?? null;
  }

  async listNotes(deckId: string): Promise<Note[]> {
    return [...this.notes.values()].filter((n) => n.deckId === deckId);
  }

  async saveNote(note: Note): Promise<void> {
    this.notes.set(note.id, structuredClone(note));
  }

  async deleteNote(id: string): Promise<void> {
    // Cascade: cards are generated from their note and meaningless without it.
    const cardIds = new Set(
      [...this.cards.values()].filter((c) => c.noteId === id).map((c) => c.id)
    );
    for (const [logId, log] of this.reviewLogs) {
      if (cardIds.has(log.cardId)) this.reviewLogs.delete(logId);
    }
    for (const cardId of cardIds) this.cards.delete(cardId);
    this.notes.delete(id);
  }

  // --- Cards ---

  async getCard(id: string): Promise<Card | null> {
    return this.cards.get(id) ?? null;
  }

  async listCards(deckId: string): Promise<Card[]> {
    return [...this.cards.values()].filter((c) => c.deckId === deckId);
  }

  async getDueCards(deckId: string, limit = 200): Promise<Card[]> {
    const now = Date.now();
    return [...this.cards.values()]
      .filter((c) => c.deckId === deckId && c.due <= now)
      .sort((a, b) => a.due - b.due)
      .slice(0, limit);
  }

  async saveCard(card: Card): Promise<void> {
    this.cards.set(card.id, structuredClone(card));
  }

  // --- Review logs ---

  async saveReviewLog(log: ReviewLog): Promise<void> {
    this.reviewLogs.set(log.id, structuredClone(log));
  }

  async getReviewLogs(cardId: string): Promise<ReviewLog[]> {
    return [...this.reviewLogs.values()]
      .filter((l) => l.cardId === cardId)
      .sort((a, b) => a.review - b.review);
  }

  // --- Import / Export ---

  async exportDeck(deckId: string): Promise<ExportedDeck> {
    const deck = this.decks.get(deckId);
    if (!deck) throw new Error(`exportDeck: deck not found: ${deckId}`);

    const notes = await this.listNotes(deckId);
    const cards = await this.listCards(deckId);
    const reviewLogs: ReviewLog[] = [];
    for (const card of cards) {
      reviewLogs.push(...(await this.getReviewLogs(card.id)));
    }

    // Phase 1 only supports built-in note types, so the deck's note type is
    // resolved from the first note. Custom note types come with NoteType storage.
    const noteTypeId = notes[0]?.noteTypeId;
    const noteType =
      BUILTIN_NOTE_TYPES.find((t) => t.id === noteTypeId) ?? BUILTIN_NOTE_TYPES[0];

    return {
      version: 1,
      exportedAt: Date.now(),
      deck: structuredClone(deck),
      noteType: structuredClone(noteType),
      notes: structuredClone(notes),
      cards: structuredClone(cards),
      reviewLogs: structuredClone(reviewLogs),
    };
  }

  async importDeck(data: ExportedDeck): Promise<void> {
    await this.saveDeck(data.deck);
    for (const note of data.notes) await this.saveNote(note);
    for (const card of data.cards) await this.saveCard(card);
    for (const log of data.reviewLogs) await this.saveReviewLog(log);
  }
}
