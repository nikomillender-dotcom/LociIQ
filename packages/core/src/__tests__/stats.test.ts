import { describe, it, expect } from "vitest";
import { computeStats, startOfLocalDay } from "../stats";
import { makeReviewLog } from "../testing";

// Local-time helpers so day bucketing is exercised in the runner's own timezone.
function localTs(y: number, m: number, d: number, h = 12): number {
  return new Date(y, m, d, h, 0, 0).getTime();
}

describe("startOfLocalDay", () => {
  it("zeroes the time component in local time", () => {
    const s = startOfLocalDay(new Date(2026, 5, 10, 14, 30, 45, 500));
    expect(s.getHours()).toBe(0);
    expect(s.getMinutes()).toBe(0);
    expect(s.getSeconds()).toBe(0);
    expect(s.getMilliseconds()).toBe(0);
    expect(s.getDate()).toBe(10);
  });
});

describe("computeStats", () => {
  it("counts reviews logged today in local time", () => {
    const now = new Date(2026, 5, 10, 9, 0, 0);
    const logs = [
      makeReviewLog("c1", { review: localTs(2026, 5, 10, 8) }),
      makeReviewLog("c1", { review: localTs(2026, 5, 10, 23) }),
      makeReviewLog("c2", { review: localTs(2026, 5, 9, 23) }), // yesterday
    ];
    expect(computeStats(logs, now).reviewedToday).toBe(2);
  });

  it("buckets the heatmap by local day", () => {
    const now = new Date(2026, 5, 10, 9, 0, 0);
    const logs = [
      makeReviewLog("c1", { review: localTs(2026, 5, 10) }),
      makeReviewLog("c1", { review: localTs(2026, 5, 10) }),
      makeReviewLog("c2", { review: localTs(2026, 5, 8) }),
    ];
    const { heatmap } = computeStats(logs, now);
    expect(heatmap["2026-06-10"]).toBe(2);
    expect(heatmap["2026-06-08"]).toBe(1);
  });

  it("counts a streak of consecutive days ending today", () => {
    const now = new Date(2026, 5, 10, 9, 0, 0);
    const logs = [
      makeReviewLog("c1", { review: localTs(2026, 5, 10) }),
      makeReviewLog("c1", { review: localTs(2026, 5, 9) }),
      makeReviewLog("c1", { review: localTs(2026, 5, 8) }),
    ];
    expect(computeStats(logs, now).streakDays).toBe(3);
  });

  it("does not break the streak when today has no reviews yet (counts through yesterday)", () => {
    const now = new Date(2026, 5, 10, 9, 0, 0); // nothing today
    const logs = [
      makeReviewLog("c1", { review: localTs(2026, 5, 9) }),
      makeReviewLog("c1", { review: localTs(2026, 5, 8) }),
    ];
    expect(computeStats(logs, now).streakDays).toBe(2);
  });

  it("breaks the streak across a gap day", () => {
    const now = new Date(2026, 5, 10, 9, 0, 0);
    const logs = [
      makeReviewLog("c1", { review: localTs(2026, 5, 10) }),
      // gap on the 9th
      makeReviewLog("c1", { review: localTs(2026, 5, 8) }),
    ];
    expect(computeStats(logs, now).streakDays).toBe(1);
  });

  it("returns zeros for no logs", () => {
    const stats = computeStats([], new Date(2026, 5, 10));
    expect(stats.reviewedToday).toBe(0);
    expect(stats.streakDays).toBe(0);
    expect(stats.heatmap).toEqual({});
  });
});
