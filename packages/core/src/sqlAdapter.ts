import type { Card, Deck, ExportedDeck, Note, ReviewLog } from "./models";
import { BUILTIN_NOTE_TYPES } from "./models";
import type { StorageAdapter } from "./storage";

/**
 * Minimal async SQLite surface, modeled on expo-sqlite's SQLiteDatabase.
 * expo-sqlite satisfies it structurally; better-sqlite3 is wrapped in a
 * tiny driver in apps/desktop. One SQL adapter, two platforms — the SQL
 * and row mapping can't drift between desktop and mobile.
 */
export type SQLiteBindValue = string | number | null;

export interface SQLiteDatabaseLike {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, ...params: SQLiteBindValue[]): Promise<unknown>;
  getFirstAsync<T>(source: string, ...params: SQLiteBindValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, ...params: SQLiteBindValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

// Mirrors the TypeScript models 1:1. Object-valued fields (config, fields,
// tags) are stored as JSON text — they're read whole, never queried into.
export const SQL_SCHEMA = `
CREATE TABLE IF NOT EXISTS decks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  parentDeckId TEXT,
  createdAt INTEGER NOT NULL,
  config TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  deckId TEXT NOT NULL,
  noteTypeId TEXT NOT NULL,
  fields TEXT NOT NULL,
  tags TEXT NOT NULL,
  imageUrl TEXT,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  noteId TEXT NOT NULL,
  deckId TEXT NOT NULL,
  templateIndex INTEGER NOT NULL,
  due INTEGER NOT NULL,
  stability REAL NOT NULL,
  difficulty REAL NOT NULL,
  elapsedDays REAL NOT NULL,
  scheduledDays REAL NOT NULL,
  reps INTEGER NOT NULL,
  lapses INTEGER NOT NULL,
  learningSteps INTEGER NOT NULL,
  state TEXT NOT NULL,
  lastReview INTEGER
);
CREATE TABLE IF NOT EXISTS review_logs (
  id TEXT PRIMARY KEY,
  cardId TEXT NOT NULL,
  rating INTEGER NOT NULL,
  state TEXT NOT NULL,
  due INTEGER NOT NULL,
  stability REAL NOT NULL,
  difficulty REAL NOT NULL,
  elapsedDays REAL NOT NULL,
  lastElapsedDays REAL NOT NULL,
  scheduledDays REAL NOT NULL,
  review INTEGER NOT NULL,
  duration INTEGER
);
CREATE INDEX IF NOT EXISTS idx_notes_deck ON notes(deckId);
CREATE INDEX IF NOT EXISTS idx_cards_deck_due ON cards(deckId, due);
CREATE INDEX IF NOT EXISTS idx_cards_note ON cards(noteId);
CREATE INDEX IF NOT EXISTS idx_logs_card_review ON review_logs(cardId, review);
`;

// Row mapping helpers. SQLite stores missing optionals as NULL; the models
// use undefined — map them back so deep-equality with in-memory objects holds.
/* eslint-disable @typescript-eslint/no-explicit-any */

function rowToDeck(row: any): Deck {
  const deck: Deck = {
    id: row.id,
    name: row.name,
    createdAt: row.createdAt,
    config: JSON.parse(row.config),
  };
  if (row.description !== null) deck.description = row.description;
  if (row.parentDeckId !== null) deck.parentDeckId = row.parentDeckId;
  return deck;
}

function rowToNote(row: any): Note {
  const note: Note = {
    id: row.id,
    deckId: row.deckId,
    noteTypeId: row.noteTypeId,
    fields: JSON.parse(row.fields),
    tags: JSON.parse(row.tags),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
  if (row.imageUrl !== null) note.imageUrl = row.imageUrl;
  return note;
}

function rowToCard(row: any): Card {
  const card: Card = {
    id: row.id,
    noteId: row.noteId,
    deckId: row.deckId,
    templateIndex: row.templateIndex,
    due: row.due,
    stability: row.stability,
    difficulty: row.difficulty,
    elapsedDays: row.elapsedDays,
    scheduledDays: row.scheduledDays,
    reps: row.reps,
    lapses: row.lapses,
    learningSteps: row.learningSteps,
    state: row.state,
  };
  if (row.lastReview !== null) card.lastReview = row.lastReview;
  return card;
}

function rowToLog(row: any): ReviewLog {
  const log: ReviewLog = {
    id: row.id,
    cardId: row.cardId,
    rating: row.rating,
    state: row.state,
    due: row.due,
    stability: row.stability,
    difficulty: row.difficulty,
    elapsedDays: row.elapsedDays,
    lastElapsedDays: row.lastElapsedDays,
    scheduledDays: row.scheduledDays,
    review: row.review,
  };
  if (row.duration !== null) log.duration = row.duration;
  return log;
}

/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * SQLite-backed StorageAdapter, driver-agnostic.
 *
 * Desktop subclasses it with a better-sqlite3 driver (main process only);
 * mobile passes expo-sqlite's SQLiteDatabase directly. Call init() before
 * first use — constructors can't await schema creation.
 */
export class SqlStorageAdapter implements StorageAdapter {
  constructor(protected db: SQLiteDatabaseLike) {}

  async init(): Promise<this> {
    await this.db.execAsync(SQL_SCHEMA);
    return this;
  }

  // --- Decks ---

  async getDeck(id: string): Promise<Deck | null> {
    const row = await this.db.getFirstAsync("SELECT * FROM decks WHERE id = ?", id);
    return row ? rowToDeck(row) : null;
  }

  async listDecks(): Promise<Deck[]> {
    return (await this.db.getAllAsync("SELECT * FROM decks")).map(rowToDeck);
  }

  async saveDeck(deck: Deck): Promise<void> {
    await this.db.runAsync(
      `INSERT OR REPLACE INTO decks (id, name, description, parentDeckId, createdAt, config)
       VALUES (?, ?, ?, ?, ?, ?)`,
      deck.id,
      deck.name,
      deck.description ?? null,
      deck.parentDeckId ?? null,
      deck.createdAt,
      JSON.stringify(deck.config)
    );
  }

  async deleteDeck(id: string): Promise<void> {
    // Cascade in one transaction so a crash can't leave orphaned rows.
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync(
        "DELETE FROM review_logs WHERE cardId IN (SELECT id FROM cards WHERE deckId = ?)",
        id
      );
      await this.db.runAsync("DELETE FROM cards WHERE deckId = ?", id);
      await this.db.runAsync("DELETE FROM notes WHERE deckId = ?", id);
      await this.db.runAsync("DELETE FROM decks WHERE id = ?", id);
    });
  }

  // --- Notes ---

  async getNote(id: string): Promise<Note | null> {
    const row = await this.db.getFirstAsync("SELECT * FROM notes WHERE id = ?", id);
    return row ? rowToNote(row) : null;
  }

  async listNotes(deckId: string): Promise<Note[]> {
    return (await this.db.getAllAsync("SELECT * FROM notes WHERE deckId = ?", deckId)).map(
      rowToNote
    );
  }

  async saveNote(note: Note): Promise<void> {
    await this.db.runAsync(
      `INSERT OR REPLACE INTO notes (id, deckId, noteTypeId, fields, tags, imageUrl, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      note.id,
      note.deckId,
      note.noteTypeId,
      JSON.stringify(note.fields),
      JSON.stringify(note.tags),
      note.imageUrl ?? null,
      note.createdAt,
      note.updatedAt
    );
  }

  async deleteNote(id: string): Promise<void> {
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync(
        "DELETE FROM review_logs WHERE cardId IN (SELECT id FROM cards WHERE noteId = ?)",
        id
      );
      await this.db.runAsync("DELETE FROM cards WHERE noteId = ?", id);
      await this.db.runAsync("DELETE FROM notes WHERE id = ?", id);
    });
  }

  // --- Cards ---

  async getCard(id: string): Promise<Card | null> {
    const row = await this.db.getFirstAsync("SELECT * FROM cards WHERE id = ?", id);
    return row ? rowToCard(row) : null;
  }

  async listCards(deckId: string): Promise<Card[]> {
    return (await this.db.getAllAsync("SELECT * FROM cards WHERE deckId = ?", deckId)).map(
      rowToCard
    );
  }

  async getDueCards(deckId: string, limit = 200): Promise<Card[]> {
    const rows = await this.db.getAllAsync(
      "SELECT * FROM cards WHERE deckId = ? AND due <= ? ORDER BY due ASC LIMIT ?",
      deckId,
      Date.now(),
      limit
    );
    return rows.map(rowToCard);
  }

  async saveCard(card: Card): Promise<void> {
    await this.db.runAsync(
      `INSERT OR REPLACE INTO cards
       (id, noteId, deckId, templateIndex, due, stability, difficulty,
        elapsedDays, scheduledDays, reps, lapses, learningSteps, state, lastReview)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      card.id,
      card.noteId,
      card.deckId,
      card.templateIndex,
      card.due,
      card.stability,
      card.difficulty,
      card.elapsedDays,
      card.scheduledDays,
      card.reps,
      card.lapses,
      card.learningSteps,
      card.state,
      card.lastReview ?? null
    );
  }

  // --- Review logs ---

  async saveReviewLog(log: ReviewLog): Promise<void> {
    await this.db.runAsync(
      `INSERT OR REPLACE INTO review_logs
       (id, cardId, rating, state, due, stability, difficulty,
        elapsedDays, lastElapsedDays, scheduledDays, review, duration)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      log.id,
      log.cardId,
      log.rating,
      log.state,
      log.due,
      log.stability,
      log.difficulty,
      log.elapsedDays,
      log.lastElapsedDays,
      log.scheduledDays,
      log.review,
      log.duration ?? null
    );
  }

  async getReviewLogs(cardId: string): Promise<ReviewLog[]> {
    const rows = await this.db.getAllAsync(
      "SELECT * FROM review_logs WHERE cardId = ? ORDER BY review ASC",
      cardId
    );
    return rows.map(rowToLog);
  }

  // --- Import / Export ---

  async exportDeck(deckId: string): Promise<ExportedDeck> {
    const deck = await this.getDeck(deckId);
    if (!deck) throw new Error(`exportDeck: deck not found: ${deckId}`);

    const notes = await this.listNotes(deckId);
    const cards = await this.listCards(deckId);
    const reviewLogs = (
      await this.db.getAllAsync(
        `SELECT * FROM review_logs
         WHERE cardId IN (SELECT id FROM cards WHERE deckId = ?)
         ORDER BY review ASC`,
        deckId
      )
    ).map(rowToLog);

    // Phase 1 only supports built-in note types (see MemoryStorageAdapter).
    const noteTypeId = notes[0]?.noteTypeId;
    const noteType =
      BUILTIN_NOTE_TYPES.find((t) => t.id === noteTypeId) ?? BUILTIN_NOTE_TYPES[0];

    return { version: 1, exportedAt: Date.now(), deck, noteType, notes, cards, reviewLogs };
  }

  async importDeck(data: ExportedDeck): Promise<void> {
    await this.db.withTransactionAsync(async () => {
      await this.saveDeck(data.deck);
      for (const note of data.notes) await this.saveNote(note);
      for (const card of data.cards) await this.saveCard(card);
      for (const log of data.reviewLogs) await this.saveReviewLog(log);
    });
  }
}
