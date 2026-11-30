import { describe, expect, it } from "vitest";
import { brandCss, brandFromSettings, brandIssues, contrast, DEFAULT_BRAND, PRESETS } from "./theme";

describe("brand theme", () => {
  it("computes WCAG contrast", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrast("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });
  it("accepts all presets", () => {
    PRESETS.forEach((p) => expect(brandIssues(p)).toEqual([]));
  });
  it("rejects colors too light for white text", () => {
    expect(brandIssues({ primary: "#fde047", dark: "#14532d" })).toHaveLength(1);
    expect(brandIssues({ primary: "#16a34a", dark: "#86efac" })).toHaveLength(1);
  });
  it("never emits unvalidated values in CSS", () => {
    const css = brandCss(brandFromSettings({ brand_primary: "red;}body{display:none", brand_font: "x", brand_radius: "y" }));
    expect(css).toContain(DEFAULT_BRAND.primary);
    expect(css).not.toContain("display:none");
  });
  it("falls back to default colors when unreadable", () => {
    expect(brandCss({ ...DEFAULT_BRAND, primary: "#ffff00" })).toContain("--brand-primary:#16a34a");
  });
});
