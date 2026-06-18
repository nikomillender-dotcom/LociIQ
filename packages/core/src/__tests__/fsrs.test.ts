import { describe, it, expect } from "vitest";
import { reviewCard, previewSchedule, scheduleReview, initFSRSFields } from "../fsrs";
import type { Card } from "../models";

function newCard(): Card {
  return {
    id: "card-1",
    noteId: "note-1",
    deckId: "deck-1",
    templateIndex: 0,
    ...initFSRSFields(),
  };
}

// A card that has already been reviewed once, so last_elapsed_days is meaningful.
function reviewedCard(): Card {
  const base = newCard();
  const first = reviewCard(base, 3, new Date("2026-01-01T10:00:00Z"));
  return first.card;
}

describe("reviewCard", () => {
  it("returns both the rescheduled card and a ReviewLog", () => {
    const { card, log } = reviewCard(newCard(), 3, new Date("2026-01-10T10:00:00Z"), () => "log-1");
    expect(card.state).not.toBe("new"); // graduated out of 'new'
    expect(log.id).toBe("log-1");
    expect(log.cardId).toBe("card-1");
    expect(log.rating).toBe(3);
  });

  it("maps every ReviewLog field from the ts-fsrs log (incl. lastElapsedDays)", () => {
    const card = reviewedCard();
    const reviewTime = new Date("2026-01-15T10:00:00Z");
    const { log } = reviewCard(card, 3, reviewTime, () => "log-2");

    expect(log.review).toBe(reviewTime.getTime());
    expect(log.rating).toBe(3);
    // lastElapsedDays is a distinct field sourced from the ts-fsrs log, not the card
    expect(typeof log.lastElapsedDays).toBe("number");
    expect(typeof log.elapsedDays).toBe("number");
    expect(typeof log.scheduledDays).toBe("number");
    expect(typeof log.stability).toBe("number");
    expect(typeof log.difficulty).toBe("number");
    expect(["new", "learning", "review", "relearning"]).toContain(log.state);
  });

  it("records review timestamp equal to the provided reviewTime", () => {
    const t = new Date("2026-03-03T08:30:00Z");
    const { log } = reviewCard(newCard(), 4, t);
    expect(log.review).toBe(t.getTime());
  });
});

describe("previewSchedule", () => {
  it("returns outcomes for all four ratings", () => {
    const preview = previewSchedule(newCard(), new Date("2026-01-10T10:00:00Z"));
    expect(Object.keys(preview).sort()).toEqual(["1", "2", "3", "4"]);
  });

  it("intervalMs equals due minus reviewTime for each outcome", () => {
    const reviewTime = new Date("2026-01-10T10:00:00Z");
    const preview = previewSchedule(newCard(), reviewTime);
    for (const rating of [1, 2, 3, 4] as const) {
      const o = preview[rating];
      expect(o.intervalMs).toBe(o.card.due - reviewTime.getTime());
    }
  });

  it("harder ratings schedule sooner than easier ones", () => {
    const preview = previewSchedule(newCard(), new Date("2026-01-10T10:00:00Z"));
    expect(preview[1].intervalMs).toBeLessThanOrEqual(preview[3].intervalMs);
    expect(preview[3].intervalMs).toBeLessThanOrEqual(preview[4].intervalMs);
  });

  it("is deterministic for the same card and frozen reviewTime (fuzz seeded by time)", () => {
    const card = reviewedCard();
    const reviewTime = new Date("2026-02-01T10:00:00Z");
    const a = previewSchedule(card, reviewTime);
    const b = previewSchedule(card, reviewTime);
    for (const rating of [1, 2, 3, 4] as const) {
      expect(a[rating].intervalMs).toBe(b[rating].intervalMs);
    }
  });

  it("the previewed outcome matches reviewCard for the same rating + reviewTime (hint == write)", () => {
    const card = reviewedCard();
    const reviewTime = new Date("2026-02-01T10:00:00Z");
    const preview = previewSchedule(card, reviewTime, () => "x");
    const committed = reviewCard(card, 3, reviewTime, () => "x");
    expect(preview[3].card.due).toBe(committed.card.due);
    expect(preview[3].card.stability).toBe(committed.card.stability);
    expect(preview[3].log).toEqual(committed.log);
  });
});

describe("scheduleReview (back-compat wrapper)", () => {
  it("returns the same card reviewCard produces", () => {
    const t = new Date("2026-01-10T10:00:00Z");
    const viaWrapper = scheduleReview(newCard(), 3, t);
    const viaReview = reviewCard(newCard(), 3, t).card;
    expect(viaWrapper.due).toBe(viaReview.due);
    expect(viaWrapper.state).toBe(viaReview.state);
  });
});
