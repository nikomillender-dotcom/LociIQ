import Dexie, { type Table } from "dexie";
import type {
  Card,
  Deck,
  ExportedDeck,
  Note,
  ReviewLog,
  StorageAdapter,
} from "@lociiq/core";
import { BUILTIN_NOTE_TYPES } from "@lociiq/core";

class LociIQDatabase extends Dexie {
  decks!: Table<Deck, string>;
  notes!: Table<Note, string>;
  cards!: Table<Card, string>;
  reviewLogs!: Table<ReviewLog, string>;

  constructor(name: string) {
    super(name);
    // [deckId+due] compound index serves getDueCards: range scan over one
    // deck's cards already ordered by due — no in-memory sort needed.
    this.version(1).stores({
      decks: "id, parentDeckId",
      notes: "id, deckId",
      cards: "id, deckId, noteId, [deckId+due]",
      reviewLogs: "id, cardId, review",
    });
  }
}

/**
 * Web (browser) StorageAdapter backed by IndexedDB via Dexie.
 *
 * IndexedDB is browser-scoped: clearing site data destroys all decks.
 * The web UI must surface an "export your decks" warning (spec §4, §12) —
 * that's a UI concern, not handled here.
 */
export class DexieStorageAdapter implements StorageAdapter {
  private db: LociIQDatabase;

  constructor(dbName = "lociiq") {
    this.db = new LociIQDatabase(dbName);
  }

  // --- Decks ---

  async getDeck(id: string): Promise<Deck | null> {
    return (await this.db.decks.get(id)) ?? null;
  }

  listDecks(): Promise<Deck[]> {
    return this.db.decks.toArray();
  }

  async saveDeck(deck: Deck): Promise<void> {
    await this.db.decks.put(deck);
  }

  async deleteDeck(id: string): Promise<void> {
    // Cascade in one transaction so a crash can't leave orphaned rows.
    await this.db.transaction(
      "rw",
      [this.db.decks, this.db.notes, this.db.cards, this.db.reviewLogs],
      async () => {
        const cardIds = await this.db.cards.where("deckId").equals(id).primaryKeys();
        await this.db.reviewLogs.where("cardId").anyOf(cardIds).delete();
        await this.db.cards.where("deckId").equals(id).delete();
        await this.db.notes.where("deckId").equals(id).delete();
        await this.db.decks.delete(id);
      }
    );
  }

  // --- Notes ---

  async getNote(id: string): Promise<Note | null> {
    return (await this.db.notes.get(id)) ?? null;
  }

  listNotes(deckId: string): Promise<Note[]> {
    return this.db.notes.where("deckId").equals(deckId).toArray();
  }

  async saveNote(note: Note): Promise<void> {
    await this.db.notes.put(note);
  }

  async deleteNote(id: string): Promise<void> {
    await this.db.transaction(
      "rw",
      [this.db.notes, this.db.cards, this.db.reviewLogs],
      async () => {
        const cardIds = await this.db.cards.where("noteId").equals(id).primaryKeys();
        await this.db.reviewLogs.where("cardId").anyOf(cardIds).delete();
        await this.db.cards.where("noteId").equals(id).delete();
        await this.db.notes.delete(id);
      }
    );
  }

  // --- Cards ---

  async getCard(id: string): Promise<Card | null> {
    return (await this.db.cards.get(id)) ?? null;
  }

  listCards(deckId: string): Promise<Card[]> {
    return this.db.cards.where("deckId").equals(deckId).toArray();
  }

  getDueCards(deckId: string, limit = 200): Promise<Card[]> {
    const now = Date.now();
    return this.db.cards
      .where("[deckId+due]")
      .between([deckId, Dexie.minKey], [deckId, now], true, true)
      .limit(limit)
      .toArray();
  }

  async saveCard(card: Card): Promise<void> {
    await this.db.cards.put(card);
  }

  // --- Review logs ---

  async saveReviewLog(log: ReviewLog): Promise<void> {
    await this.db.reviewLogs.put(log);
  }

  getReviewLogs(cardId: string): Promise<ReviewLog[]> {
    // sortBy gives ascending review-time order (the conformance contract)
    return this.db.reviewLogs.where("cardId").equals(cardId).sortBy("review");
  }

  // --- Import / Export ---

  async exportDeck(deckId: string): Promise<ExportedDeck> {
    const deck = await this.getDeck(deckId);
    if (!deck) throw new Error(`exportDeck: deck not found: ${deckId}`);

    const notes = await this.listNotes(deckId);
    const cards = await this.listCards(deckId);
    const cardIds = cards.map((c) => c.id);
    const reviewLogs = await this.db.reviewLogs
      .where("cardId")
      .anyOf(cardIds)
      .sortBy("review");

    // Phase 1 only supports built-in note types (see MemoryStorageAdapter).
    const noteTypeId = notes[0]?.noteTypeId;
    const noteType =
      BUILTIN_NOTE_TYPES.find((t) => t.id === noteTypeId) ?? BUILTIN_NOTE_TYPES[0];

    return {
      version: 1,
      exportedAt: Date.now(),
      deck,
      noteType,
      notes,
      cards,
      reviewLogs,
    };
  }

  async importDeck(data: ExportedDeck): Promise<void> {
    await this.db.transaction(
      "rw",
      [this.db.decks, this.db.notes, this.db.cards, this.db.reviewLogs],
      async () => {
        await this.db.decks.put(data.deck);
        await this.db.notes.bulkPut(data.notes);
        await this.db.cards.bulkPut(data.cards);
        await this.db.reviewLogs.bulkPut(data.reviewLogs);
      }
    );
  }
}
