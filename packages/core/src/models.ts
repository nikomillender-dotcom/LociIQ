export interface Note {
  id: string;
  deckId: string;
  noteTypeId: string;
  fields: Record<string, string>;
  tags: string[];
  imageUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Card {
  id: string;
  noteId: string;
  deckId: string;
  templateIndex: number;
  due: number;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  learningSteps: number;
  state: "new" | "learning" | "review" | "relearning";
  lastReview?: number;
}

export interface DeckConfig {
  newCardsPerDay: number;
  reviewsPerDay: number;
  /** Minutes between learning steps, e.g. [1, 10] */
  learningSteps: number[];
  /** Minutes between relearning steps, e.g. [10] */
  relearningSteps: number[];
  graduatingInterval: number;
  easyInterval: number;
}

export interface Deck {
  id: string;
  name: string;
  description?: string;
  parentDeckId?: string;
  createdAt: number;
  config: DeckConfig;
}

export interface NoteType {
  id: string;
  name: string;
  fields: string[];
  templates: CardTemplate[];
}

export interface CardTemplate {
  name: string;
  frontTemplate: string;
  backTemplate: string;
}

export interface ReviewLog {
  id: string;
  cardId: string;
  rating: 1 | 2 | 3 | 4;
  state: Card["state"];
  due: number;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  lastElapsedDays: number;
  scheduledDays: number;
  review: number;
  duration?: number;
}

export interface ExportedDeck {
  version: number;
  exportedAt: number;
  deck: Deck;
  noteType: NoteType;
  notes: Note[];
  cards: Card[];
  reviewLogs: ReviewLog[];
}

/** Default deck config applied to new decks. */
export const DEFAULT_DECK_CONFIG: DeckConfig = {
  newCardsPerDay: 20,
  reviewsPerDay: 200,
  learningSteps: [1, 10],
  relearningSteps: [10],
  graduatingInterval: 1,
  easyInterval: 4,
};

/** Built-in note types shipped with the app. */
export const BUILTIN_NOTE_TYPE_IDS = {
  BASIC: "builtin-basic",
  BASIC_REVERSED: "builtin-basic-reversed",
} as const;

export const BUILTIN_NOTE_TYPES: NoteType[] = [
  {
    id: BUILTIN_NOTE_TYPE_IDS.BASIC,
    name: "Basic",
    fields: ["Front", "Back"],
    templates: [
      {
        name: "Card 1",
        frontTemplate: "{{Front}}",
        backTemplate: "{{FrontSide}}<hr>{{Back}}",
      },
    ],
  },
  {
    id: BUILTIN_NOTE_TYPE_IDS.BASIC_REVERSED,
    name: "Basic (and reversed card)",
    fields: ["Front", "Back"],
    templates: [
      {
        name: "Card 1",
        frontTemplate: "{{Front}}",
        backTemplate: "{{FrontSide}}<hr>{{Back}}",
      },
      {
        name: "Card 2 (reverse)",
        frontTemplate: "{{Back}}",
        backTemplate: "{{FrontSide}}<hr>{{Front}}",
      },
    ],
  },
];
