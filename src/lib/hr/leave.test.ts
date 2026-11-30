import { describe, expect, it } from "vitest";
import { businessDays, computeBalance, leaveError } from "./leave";

describe("leave helpers", () => {
  it("counts working days only", () => {
    expect(businessDays("2030-01-07", "2030-01-11")).toBe(5);
    expect(businessDays("2030-01-11", "2030-01-14")).toBe(2);
    expect(businessDays("2030-01-12", "2030-01-13")).toBe(0);
    expect(businessDays("2030-01-11", "2030-01-07")).toBe(0);
    expect(businessDays("bad", "2030-01-07")).toBe(0);
  });
  it("computes balance with unlimited type", () => {
    const reqs = [{ days: 3, status: "approved" }, { days: 2, status: "pending" }, { days: 9, status: "rejected" }];
    expect(computeBalance(10, reqs)).toEqual({ allowance: 10, used: 3, pending: 2, remaining: 5 });
    expect(computeBalance(null, reqs).remaining).toBeNull();
  });
  it("maps db errors to messages", () => {
    expect(leaveError("overlap")).toMatch(/chevauchent/);
    expect(leaveError("whatever")).toMatch(/impossible/);
  });
});
