export const HEX = /^#[0-9a-fA-F]{6}$/;

export const FONTS = {
  system: { label: "Moderne (système)", stack: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  serif: { label: "Classique (serif)", stack: 'Georgia, "Times New Roman", serif' },
  rounded: { label: "Arrondie", stack: 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif' },
  mono: { label: "Technique (mono)", stack: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' },
} as const;
export type BrandFont = keyof typeof FONTS;

export const RADII = {
  sharp: { label: "Anguleux", md: "0.125rem", lg: "0.25rem", xl: "0.375rem" },
  rounded: { label: "Arrondi", md: "0.375rem", lg: "0.5rem", xl: "0.75rem" },
  pill: { label: "Très arrondi", md: "0.75rem", lg: "1rem", xl: "1.5rem" },
} as const;
export type BrandRadius = keyof typeof RADII;

export type Brand = {
  name: string | null;
  primary: string;
  dark: string;
  font: BrandFont;
  radius: BrandRadius;
  tagline: string | null;
};

export const DEFAULT_BRAND: Brand = { name: null, primary: "#16a34a", dark: "#14532d", font: "system", radius: "rounded", tagline: null };

export const PRESETS: { label: string; primary: string; dark: string }[] = [
  { label: "Vert solaire", primary: "#16a34a", dark: "#14532d" },
  { label: "Océan", primary: "#0369a1", dark: "#0c2d48" },
  { label: "Indigo", primary: "#4f46e5", dark: "#1e1b4b" },
  { label: "Orange énergie", primary: "#c2410c", dark: "#431407" },
  { label: "Rose", primary: "#be185d", dark: "#500724" },
  { label: "Ardoise", primary: "#334155", dark: "#0f172a" },
];

const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
};

// Rapport de contraste WCAG entre deux couleurs hexadécimales.
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Les textes des boutons et de la barre latérale sont blancs : les couleurs doivent rester lisibles.
export function brandIssues(b: Pick<Brand, "primary" | "dark">): string[] {
  const issues: string[] = [];
  if (!HEX.test(b.primary) || !HEX.test(b.dark)) return ["Couleur invalide."];
  if (contrast(b.primary, "#ffffff") < 3) issues.push("La couleur principale est trop claire : le texte blanc des boutons serait illisible.");
  if (contrast(b.dark, "#ffffff") < 4.5) issues.push("La couleur de la barre latérale est trop claire : le texte blanc serait illisible.");
  return issues;
}

// Mélange avec du blanc : fond doux dérivé de la couleur principale.
export function tint(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  const v = (mix((n >> 16) & 255) << 16) | (mix((n >> 8) & 255) << 8) | mix(n & 255);
  return `#${v.toString(16).padStart(6, "0")}`;
}

// CSS injecté dans <style> : toutes les valeurs proviennent de listes fermées ou de couleurs validées.
export function brandCss(b: Brand): string {
  const ok = brandIssues(b).length === 0 ? b : { ...b, primary: DEFAULT_BRAND.primary, dark: DEFAULT_BRAND.dark };
  const r = RADII[b.radius] ?? RADII.rounded;
  const f = FONTS[b.font] ?? FONTS.system;
  return `:root{--brand-primary:${ok.primary};--brand-dark:${ok.dark};--brand-soft:${tint(ok.primary, 0.92)};--brand-radius-md:${r.md};--brand-radius-lg:${r.lg};--brand-radius-xl:${r.xl};--brand-font:${f.stack}}`;
}

export function brandFromSettings(s: Record<string, unknown> | null | undefined): Brand {
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
  const hex = (v: unknown, d: string) => (typeof v === "string" && HEX.test(v) ? v : d);
  return {
    name: str(s?.brand_name),
    primary: hex(s?.brand_primary, DEFAULT_BRAND.primary),
    dark: hex(s?.brand_dark, DEFAULT_BRAND.dark),
    font: (s?.brand_font as BrandFont) in FONTS ? (s?.brand_font as BrandFont) : "system",
    radius: (s?.brand_radius as BrandRadius) in RADII ? (s?.brand_radius as BrandRadius) : "rounded",
    tagline: str(s?.brand_tagline),
  };
}
