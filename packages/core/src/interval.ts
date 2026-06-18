/**
 * Format a scheduling interval (ms from now until due) as a short human label
 * for rating-button hints: "<1m", "10m", "1h", "1d", "4d", "3mo", "1.2y".
 *
 * Derived from the due-delta in ms, NOT from Card.scheduledDays — learning-step
 * intervals (e.g. Again → 1 minute) have scheduledDays = 0, which would render
 * a misleading "0d".
 */
export function formatInterval(ms: number): string {
  if (ms < 60_000) return "<1m";

  const minutes = ms / 60_000;
  if (minutes < 60) return `${Math.round(minutes)}m`;

  const hours = minutes / 60;
  if (hours < 24) return `${Math.round(hours)}h`;

  const days = hours / 24;
  if (days < 30) return `${Math.round(days)}d`;

  const months = days / 30;
  if (months < 12) return `${Math.round(months)}mo`;

  const years = days / 365;
  return `${Math.round(years * 10) / 10}y`;
}
