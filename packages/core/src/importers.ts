import type { ExportedDeck } from "./models";

export interface ImportedDeck {
  deck: ExportedDeck;
  warnings: string[];
}

// TODO (Phase 4): implement format-specific parsers (Anki .apkg, Quizlet .txt/.csv, NJM .njmdeck)
export async function detectAndImport(_file: File): Promise<ImportedDeck> {
  throw new Error("detectAndImport: not yet implemented");
}
