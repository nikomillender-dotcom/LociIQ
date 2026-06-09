import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card as FSRSCard,
} from "ts-fsrs";
import type { Card } from "./models";

const params = generatorParameters({ enable_fuzz: true });
const f = fsrs(params);

// ts-fsrs State enum → our string union
const stateToString: Record<State, Card["state"]> = {
  [State.New]: "new",
  [State.Learning]: "learning",
  [State.Review]: "review",
  [State.Relearning]: "relearning",
};

// Our string union → ts-fsrs State enum
const stringToState: Record<Card["state"], State> = {
  new: State.New,
  learning: State.Learning,
  review: State.Review,
  relearning: State.Relearning,
};

function cardToFSRS(card: Card): FSRSCard {
  return {
    due: new Date(card.due),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsedDays,
    scheduled_days: card.scheduledDays,
    reps: card.reps,
    lapses: card.lapses,
    state: stringToState[card.state],
    last_review: card.lastReview ? new Date(card.lastReview) : undefined,
    learning_steps: card.learningSteps ?? 0,
  };
}

function fsrsCardToCard(fsrsCard: FSRSCard, original: Card): Card {
  return {
    ...original,
    due: fsrsCard.due.getTime(),
    stability: fsrsCard.stability,
    difficulty: fsrsCard.difficulty,
    elapsedDays: fsrsCard.elapsed_days,
    scheduledDays: fsrsCard.scheduled_days,
    reps: fsrsCard.reps,
    lapses: fsrsCard.lapses,
    state: stateToString[fsrsCard.state],
    lastReview: fsrsCard.last_review?.getTime(),
    learningSteps: fsrsCard.learning_steps,
  };
}

// Rating values 1-4 align with ts-fsrs Rating enum (Again=1, Hard=2, Good=3, Easy=4).
// Rating.Manual (0) is excluded — f.repeat() only returns entries for reviewable ratings.
type ReviewRating = Rating.Again | Rating.Hard | Rating.Good | Rating.Easy;

const ratingMap: Record<1 | 2 | 3 | 4, ReviewRating> = {
  1: Rating.Again,
  2: Rating.Hard,
  3: Rating.Good,
  4: Rating.Easy,
};

/**
 * Schedule a card after a review. Returns an updated Card with new FSRS fields.
 * rating: 1=Again, 2=Hard, 3=Good, 4=Easy
 */
export function scheduleReview(card: Card, rating: 1 | 2 | 3 | 4, reviewTime: Date): Card {
  const fsrsCard = cardToFSRS(card);
  const scheduling = f.repeat(fsrsCard, reviewTime);
  const result = scheduling[ratingMap[rating]].card;
  return fsrsCardToCard(result, card);
}

/** Returns cards due by `now`, sorted by due ascending, up to `limit`. */
export function getDueCards(cards: Card[], now: Date, limit = 200): Card[] {
  return cards
    .filter((c) => c.due <= now.getTime())
    .sort((a, b) => a.due - b.due)
    .slice(0, limit);
}

/** Create a fresh FSRS card (state='new') for a newly created Card. */
export function initFSRSFields(): Pick<
  Card,
  | "due"
  | "stability"
  | "difficulty"
  | "elapsedDays"
  | "scheduledDays"
  | "reps"
  | "lapses"
  | "state"
  | "learningSteps"
> {
  const empty = createEmptyCard();
  return {
    due: empty.due.getTime(),
    stability: empty.stability,
    difficulty: empty.difficulty,
    elapsedDays: empty.elapsed_days,
    scheduledDays: empty.scheduled_days,
    reps: empty.reps,
    lapses: empty.lapses,
    state: "new",
    learningSteps: empty.learning_steps,
  };
}
