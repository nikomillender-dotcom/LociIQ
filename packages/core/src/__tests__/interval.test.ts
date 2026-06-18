import { describe, it, expect } from "vitest";
import { formatInterval } from "../interval";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe("formatInterval", () => {
  it("shows <1m for sub-minute intervals", () => {
    expect(formatInterval(0)).toBe("<1m");
    expect(formatInterval(30_000)).toBe("<1m");
  });

  it("shows minutes under an hour", () => {
    expect(formatInterval(MIN)).toBe("1m");
    expect(formatInterval(10 * MIN)).toBe("10m");
  });

  it("shows hours under a day", () => {
    expect(formatInterval(HOUR)).toBe("1h");
    expect(formatInterval(6 * HOUR)).toBe("6h");
  });

  it("shows days under a month", () => {
    expect(formatInterval(DAY)).toBe("1d");
    expect(formatInterval(4 * DAY)).toBe("4d");
    expect(formatInterval(14 * DAY)).toBe("14d");
  });

  it("shows months under a year", () => {
    expect(formatInterval(60 * DAY)).toBe("2mo");
  });

  it("shows years for long intervals", () => {
    expect(formatInterval(365 * DAY)).toBe("1y");
    expect(formatInterval(2 * 365 * DAY)).toBe("2y");
  });

  it("never renders 0d for a short (learning-step) interval", () => {
    // a 1-minute learning step has scheduledDays=0 but must not show "0d"
    expect(formatInterval(MIN)).not.toContain("d");
  });
});
