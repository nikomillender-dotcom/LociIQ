import type { Card, DeckConfig } from "./models";

/**
 * "Due today" means due before end of day in the user's LOCAL timezone
 * (spec §12). Timestamps are stored as UTC unix ms; the local offset is
 * applied here at query time, never at storage time.
 */
export function endOfLocalDay(now: Date = new Date()): Date {
  const d = new Date(now);
  d.setHours(23, 59, 59, 999);
  return d;
}

export interface ReviewQueue {
  /** Learning/review/relearning cards due before end of local day, oldest first. */
  dueCards: Card[];
  /** New cards to introduce today, capped by DeckConfig.newCardsPerDay. */
  newCards: Card[];
}

/**
 * Build the day's review queue for a deck ("15 cards due · 5 new").
 *
 * New cards are excluded from dueCards even though their due timestamp is in
 * the past (createEmptyCard sets due = creation time) — they're gated by the
 * newCardsPerDay limit instead, so a big import doesn't flood the queue.
 */
export function buildReviewQueue(
  cards: Card[],
  config: DeckConfig,
  now: Date = new Date()
): ReviewQueue {
  const cutoff = endOfLocalDay(now).getTime();

  const dueCards = cards
    .filter((c) => c.state !== "new" && c.due <= cutoff)
    .sort((a, b) => a.due - b.due)
    .slice(0, config.reviewsPerDay);

  const newCards = cards.filter((c) => c.state === "new").slice(0, config.newCardsPerDay);

  return { dueCards, newCards };
}
