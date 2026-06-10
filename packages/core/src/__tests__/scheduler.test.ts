import { describe, it, expect } from "vitest";
import { buildReviewQueue, endOfLocalDay } from "../scheduler";
import { DEFAULT_DECK_CONFIG } from "../models";
import { makeCard } from "../testing";

describe("endOfLocalDay", () => {
  it("returns 23:59:59.999 local time on the same day", () => {
    const now = new Date(2026, 5, 10, 14, 30, 0); // June 10, 2:30pm local
    const end = endOfLocalDay(now);
    expect(end.getFullYear()).toBe(2026);
    expect(end.getMonth()).toBe(5);
    expect(end.getDate()).toBe(10);
    expect(end.getHours()).toBe(23);
    expect(end.getMinutes()).toBe(59);
    expect(end.getSeconds()).toBe(59);
    expect(end.getMilliseconds()).toBe(999);
  });
});

describe("buildReviewQueue", () => {
  const now = new Date(2026, 5, 10, 9, 0, 0); // 9am local

  it("includes review cards due later today (before local midnight)", () => {
    const tonight = new Date(2026, 5, 10, 22, 0, 0).getTime(); // 10pm today
    const tomorrow = new Date(2026, 5, 11, 8, 0, 0).getTime(); // 8am tomorrow
    const cards = [
      makeCard("d", "n", { state: "review", due: tonight }),
      makeCard("d", "n", { state: "review", due: tomorrow }),
    ];
    const queue = buildReviewQueue(cards, DEFAULT_DECK_CONFIG, now);
    expect(queue.dueCards).toHaveLength(1);
    expect(queue.dueCards[0].due).toBe(tonight);
  });

  it("sorts due cards oldest first", () => {
    const t = now.getTime();
    const cards = [
      makeCard("d", "n", { state: "review", due: t - 1_000 }),
      makeCard("d", "n", { state: "relearning", due: t - 100_000 }),
      makeCard("d", "n", { state: "learning", due: t - 10_000 }),
    ];
    const queue = buildReviewQueue(cards, DEFAULT_DECK_CONFIG, now);
    expect(queue.dueCards.map((c) => c.due)).toEqual([t - 100_000, t - 10_000, t - 1_000]);
  });

  it("excludes new cards from dueCards and gates them by newCardsPerDay", () => {
    const t = now.getTime();
    const cards = [
      ...Array.from({ length: 30 }, () => makeCard("d", "n", { state: "new" as const, due: t - 1000 })),
      makeCard("d", "n", { state: "review", due: t - 1000 }),
    ];
    const queue = buildReviewQueue(cards, DEFAULT_DECK_CONFIG, now);
    expect(queue.dueCards).toHaveLength(1); // only the review card
    expect(queue.newCards).toHaveLength(DEFAULT_DECK_CONFIG.newCardsPerDay); // 20, not 30
  });

  it("caps due cards at reviewsPerDay", () => {
    const t = now.getTime();
    const config = { ...DEFAULT_DECK_CONFIG, reviewsPerDay: 5 };
    const cards = Array.from({ length: 10 }, (_, i) =>
      makeCard("d", "n", { state: "review" as const, due: t - i * 1000 - 1000 })
    );
    const queue = buildReviewQueue(cards, config, now);
    expect(queue.dueCards).toHaveLength(5);
  });

  it("returns empty queue for no cards", () => {
    const queue = buildReviewQueue([], DEFAULT_DECK_CONFIG, now);
    expect(queue.dueCards).toHaveLength(0);
    expect(queue.newCards).toHaveLength(0);
  });
});
