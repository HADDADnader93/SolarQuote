import { describe, expect, it } from "vitest";
import { hasFeature, quotaReached, seatsReached } from "./plans";
import { canTransition, isEditableInPlace } from "../quote/status";

describe("limites d'abonnement", () => {
  it("applique les quotas mensuels", () => {
    expect(quotaReached("starter", 9)).toBe(false);
    expect(quotaReached("starter", 10)).toBe(true);
    expect(quotaReached("pro", 50)).toBe(true);
    expect(quotaReached("business", 10_000)).toBe(false);
  });
  it("réserve le multi-utilisateurs à Business", () => {
    expect(seatsReached("pro", 1)).toBe(true);
    expect(seatsReached("business", 25)).toBe(false);
    expect(hasFeature("pro", "multi_user")).toBe(false);
    expect(hasFeature("pro", "advanced_margins")).toBe(true);
  });
});

describe("statuts de devis", () => {
  it("contrôle les transitions", () => {
    expect(canTransition("draft", "sent")).toBe(true);
    expect(canTransition("draft", "accepted")).toBe(false);
    expect(canTransition("accepted", "draft")).toBe(false);
    expect(isEditableInPlace("sent")).toBe(false);
  });
});
