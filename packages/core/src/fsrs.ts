import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card as FSRSCard,
  type ReviewLog as FSRSReviewLog,
} from "ts-fsrs";
import type { Card, ReviewLog } from "./models";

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

// Map a ts-fsrs review log to our ReviewLog. lastElapsedDays comes ONLY from
// here — it is the elapsed days as of the PREVIOUS review and is not stored on
// Card, so a ReviewLog cannot be reconstructed from a Card snapshot alone.
function fsrsLogToReviewLog(
  log: FSRSReviewLog,
  cardId: string,
  rating: 1 | 2 | 3 | 4,
  idFn: () => string
): ReviewLog {
  return {
    id: idFn(),
    cardId,
    rating,
    // log.state is the card's state at review time (pre-transition), per revlog convention
    state: stateToString[log.state],
    due: log.due.getTime(),
    stability: log.stability,
    difficulty: log.difficulty,
    elapsedDays: log.elapsed_days,
    lastElapsedDays: log.last_elapsed_days,
    scheduledDays: log.scheduled_days,
    review: log.review.getTime(),
  };
}

const defaultIdFn = (): string => crypto.randomUUID();

/**
 * Review a card: returns the rescheduled Card AND the ReviewLog to persist,
 * both derived from a single ts-fsrs scheduling pass at `reviewTime`.
 * rating: 1=Again, 2=Hard, 3=Good, 4=Easy
 *
 * Callers driving a review session should prefer previewSchedule (to show
 * per-rating interval hints) and reuse the chosen outcome, so the displayed
 * hint exactly matches what is committed — fuzz is seeded from reviewTime, so
 * a second pass at a later timestamp would drift.
 */
export function reviewCard(
  card: Card,
  rating: 1 | 2 | 3 | 4,
  reviewTime: Date,
  idFn: () => string = defaultIdFn
): { card: Card; log: ReviewLog } {
  const scheduling = f.repeat(cardToFSRS(card), reviewTime);
  const item = scheduling[ratingMap[rating]];
  return {
    card: fsrsCardToCard(item.card, card),
    log: fsrsLogToReviewLog(item.log, card.id, rating, idFn),
  };
}

export interface ScheduleOutcome {
  card: Card;
  log: ReviewLog;
  /** ms from reviewTime until the new due date — the source of truth for interval hints. */
  intervalMs: number;
}

/**
 * Preview all four rating outcomes from a SINGLE scheduling pass at `reviewTime`.
 * The review-queue UI shows formatInterval(outcome.intervalMs) on each rating
 * button, then on rate reuses the chosen outcome's card+log for the commit —
 * guaranteeing the hint equals the applied interval.
 */
export function previewSchedule(
  card: Card,
  reviewTime: Date,
  idFn: () => string = defaultIdFn
): Record<1 | 2 | 3 | 4, ScheduleOutcome> {
  const scheduling = f.repeat(cardToFSRS(card), reviewTime);
  const build = (rating: 1 | 2 | 3 | 4): ScheduleOutcome => {
    const item = scheduling[ratingMap[rating]];
    const newCard = fsrsCardToCard(item.card, card);
    return {
      card: newCard,
      log: fsrsLogToReviewLog(item.log, card.id, rating, idFn),
      intervalMs: newCard.due - reviewTime.getTime(),
    };
  };
  return { 1: build(1), 2: build(2), 3: build(3), 4: build(4) };
}

/**
 * Schedule a card after a review, returning only the updated Card.
 * Thin wrapper over reviewCard for callers that don't need the ReviewLog.
 * rating: 1=Again, 2=Hard, 3=Good, 4=Easy
 */
export function scheduleReview(card: Card, rating: 1 | 2 | 3 | 4, reviewTime: Date): Card {
  return reviewCard(card, rating, reviewTime).card;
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
