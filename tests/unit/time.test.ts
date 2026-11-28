import { describe, expect, it } from "vitest";
import { isSlotInPast, monthGrid, sgLocalToIso, sgToday, addDays, isValidIsoDate } from "@/lib/time";

describe("time helpers (Asia/Singapore)", () => {
  it("uses the Singapore date, not UTC", () => {
    // 2026-12-01 17:00 UTC = 2026-12-02 01:00 in Singapore
    expect(sgToday(new Date("2026-12-01T17:00:00Z"))).toBe("2026-12-02");
  });
  it("detects past slots", () => {
    const now = new Date("2026-12-02T06:30:00Z"); // 14:30 SG
    expect(isSlotInPast("2026-12-02", "14:00", now)).toBe(true);
    expect(isSlotInPast("2026-12-02", "16:00", now)).toBe(false);
    expect(isSlotInPast("2026-12-01", "16:00", now)).toBe(true);
  });
  it("builds a Sunday-first month grid", () => {
    const g = monthGrid(2026, 11); // 1 Nov 2026 is a Sunday
    expect(g[0]).toBe("2026-11-01");
    expect(g.length % 7).toBe(0);
    const d = monthGrid(2026, 12); // 1 Dec 2026 is a Tuesday
    expect(d.slice(0, 3)).toEqual([null, null, "2026-12-01"]);
  });
  it("converts Singapore local time to ISO", () => {
    expect(sgLocalToIso("2026-12-02T10:00")).toBe("2026-12-02T02:00:00.000Z");
  });
  it("validates and adds dates", () => {
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});
