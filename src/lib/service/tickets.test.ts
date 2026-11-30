import { describe, expect, it } from "vitest";
import { avgResolutionHours, parisToDate, dueAt, isOverdue, parseSla, ticketRef } from "./tickets";

describe("service tickets", () => {
  it("parses only valid SLA values", () => {
    expect(parseSla({ urgent: 4, low: -1, high: "x", normal: 0, bogus: 3 })).toEqual({ urgent: 4 });
    expect(parseSla(null)).toEqual({});
  });
  it("computes due date only when SLA configured", () => {
    const t = new Date("2030-01-01T08:00:00Z");
    expect(dueAt(t, "urgent", { urgent: 4 })?.toISOString()).toBe("2030-01-01T12:00:00.000Z");
    expect(dueAt(t, "low", { urgent: 4 })).toBeNull();
  });
  it("flags overdue open tickets only", () => {
    const now = new Date("2030-01-02T00:00:00Z");
    expect(isOverdue({ status: "open", due_at: "2030-01-01T00:00:00Z" }, now)).toBe(true);
    expect(isOverdue({ status: "resolved", due_at: "2030-01-01T00:00:00Z" }, now)).toBe(false);
    expect(isOverdue({ status: "open", due_at: null }, now)).toBe(false);
  });
  it("formats refs and averages resolution time", () => {
    expect(ticketRef(7)).toBe("SAV-0007");
    expect(avgResolutionHours([{ created_at: "2030-01-01T00:00:00Z", resolved_at: "2030-01-01T04:00:00Z" }, { created_at: "2030-01-01T00:00:00Z", resolved_at: null }])).toBe(4);
    expect(avgResolutionHours([])).toBeNull();
  });
  it("reads local times as Paris time (DST aware)", () => {
    expect(parisToDate("2030-01-15T09:00")?.toISOString()).toBe("2030-01-15T08:00:00.000Z");
    expect(parisToDate("2030-07-15T09:00")?.toISOString()).toBe("2030-07-15T07:00:00.000Z");
    expect(parisToDate("nope")).toBeNull();
  });
});
