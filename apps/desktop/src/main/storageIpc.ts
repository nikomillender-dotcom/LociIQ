import { ipcMain } from "electron";
import type { Card, Deck, ExportedDeck, Note, ReviewLog, StorageAdapter } from "@lociiq/core";
import { IPC } from "./ipc-channels";

/**
 * Bridges the renderer to the main-process StorageAdapter (spec §12:
 * all DB access flows through ipcMain.handle / ipcRenderer.invoke).
 *
 * Each handler is a thin pass-through — no business logic here, that
 * belongs in @lociiq/core where it's shared across platforms.
 */
export function registerStorageIpc(adapter: StorageAdapter): void {
  ipcMain.handle(IPC.DB_GET_DECK, (_e, id: string) => adapter.getDeck(id));
  ipcMain.handle(IPC.DB_LIST_DECKS, () => adapter.listDecks());
  ipcMain.handle(IPC.DB_SAVE_DECK, (_e, deck: Deck) => adapter.saveDeck(deck));
  ipcMain.handle(IPC.DB_DELETE_DECK, (_e, id: string) => adapter.deleteDeck(id));

  ipcMain.handle(IPC.DB_GET_NOTE, (_e, id: string) => adapter.getNote(id));
  ipcMain.handle(IPC.DB_LIST_NOTES, (_e, deckId: string) => adapter.listNotes(deckId));
  ipcMain.handle(IPC.DB_SAVE_NOTE, (_e, note: Note) => adapter.saveNote(note));
  ipcMain.handle(IPC.DB_DELETE_NOTE, (_e, id: string) => adapter.deleteNote(id));

  ipcMain.handle(IPC.DB_LIST_CARDS, (_e, deckId: string) => adapter.listCards(deckId));
  ipcMain.handle(IPC.DB_GET_DUE_CARDS, (_e, deckId: string, limit?: number) =>
    adapter.getDueCards(deckId, limit)
  );
  ipcMain.handle(IPC.DB_SAVE_CARD, (_e, card: Card) => adapter.saveCard(card));

  ipcMain.handle(IPC.DB_SAVE_REVIEW_LOG, (_e, log: ReviewLog) => adapter.saveReviewLog(log));
  ipcMain.handle(IPC.DB_GET_REVIEW_LOGS, (_e, cardId: string) => adapter.getReviewLogs(cardId));

  ipcMain.handle(IPC.DB_EXPORT_DECK, (_e, deckId: string) => adapter.exportDeck(deckId));
  ipcMain.handle(IPC.DB_IMPORT_DECK, (_e, data: ExportedDeck) => adapter.importDeck(data));
}
