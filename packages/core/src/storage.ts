import type { Card, Deck, ExportedDeck, Note, ReviewLog } from "./models";

export interface StorageAdapter {
  // Decks
  getDeck(id: string): Promise<Deck | null>;
  listDecks(): Promise<Deck[]>;
  saveDeck(deck: Deck): Promise<void>;
  deleteDeck(id: string): Promise<void>;

  // Notes
  getNote(id: string): Promise<Note | null>;
  listNotes(deckId: string): Promise<Note[]>;
  saveNote(note: Note): Promise<void>;
  deleteNote(id: string): Promise<void>;

  // Cards
  getCard(id: string): Promise<Card | null>;
  listCards(deckId: string): Promise<Card[]>;
  /** Returns cards with due <= now, sorted by due ascending, up to limit. */
  getDueCards(deckId: string, limit?: number): Promise<Card[]>;
  saveCard(card: Card): Promise<void>;

  // Review logs
  saveReviewLog(log: ReviewLog): Promise<void>;
  getReviewLogs(cardId: string): Promise<ReviewLog[]>;

  // Import / Export
  exportDeck(deckId: string): Promise<ExportedDeck>;
  importDeck(data: ExportedDeck): Promise<void>;
}
