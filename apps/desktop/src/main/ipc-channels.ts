/** Typed IPC channel names shared between main and renderer. */
export const IPC = {
  // Storage — Decks
  DB_LIST_DECKS: "db:listDecks",
  DB_GET_DECK: "db:getDeck",
  DB_SAVE_DECK: "db:saveDeck",
  DB_DELETE_DECK: "db:deleteDeck",
  // Storage — Notes
  DB_LIST_NOTES: "db:listNotes",
  DB_GET_NOTE: "db:getNote",
  DB_SAVE_NOTE: "db:saveNote",
  DB_DELETE_NOTE: "db:deleteNote",
  // Storage — Cards
  DB_LIST_CARDS: "db:listCards",
  DB_GET_DUE_CARDS: "db:getDueCards",
  DB_SAVE_CARD: "db:saveCard",
  // Storage — Review Logs
  DB_SAVE_REVIEW_LOG: "db:saveReviewLog",
  DB_GET_REVIEW_LOGS: "db:getReviewLogs",
  // Import / Export
  DB_EXPORT_DECK: "db:exportDeck",
  DB_IMPORT_DECK: "db:importDeck",
  // File system
  FS_SHOW_OPEN_DIALOG: "fs:showOpenDialog",
  FS_SHOW_SAVE_DIALOG: "fs:showSaveDialog",
} as const;

export type IPCChannel = (typeof IPC)[keyof typeof IPC];
