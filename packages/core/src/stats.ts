import type { ReviewLog } from "./models";

/** Local-timezone start of day (00:00:00.000), mirroring scheduler.endOfLocalDay. */
export function startOfLocalDay(now: Date = new Date()): Date {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d;
}

// YYYY-MM-DD in LOCAL time — heatmap buckets must align with the local day the
// user actually studied, consistent with the local-day due cutoff (spec §12).
function localDayKey(ts: number): string {
  const d = new Date(ts);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export interface ReviewStats {
  /** Reviews logged on the local day containing `now`. */
  reviewedToday: number;
  /** Consecutive local days (ending today, or yesterday if today is empty) with ≥1 review. */
  streakDays: number;
  /** local-day key → review count, for the heatmap. */
  heatmap: Record<string, number>;
}

/**
 * Aggregate review history into dashboard stats. Pure; computed from whatever
 * logs survive — deleting a deck/note cascades its ReviewLogs, so its history
 * leaves the heatmap (documented behavior, surfaced in delete confirmations).
 */
export function computeStats(logs: ReviewLog[], now: Date = new Date()): ReviewStats {
  const heatmap: Record<string, number> = {};
  for (const log of logs) {
    const key = localDayKey(log.review);
    heatmap[key] = (heatmap[key] ?? 0) + 1;
  }

  const reviewedToday = heatmap[localDayKey(now.getTime())] ?? 0;

  // Streak: walk back from today. A day with no reviews yet doesn't break the
  // streak (you may study later), so if today is empty we start at yesterday.
  let streakDays = 0;
  const cursor = startOfLocalDay(now);
  if ((heatmap[localDayKey(cursor.getTime())] ?? 0) === 0) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while ((heatmap[localDayKey(cursor.getTime())] ?? 0) > 0) {
    streakDays++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { reviewedToday, streakDays, heatmap };
}
