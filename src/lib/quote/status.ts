export const QUOTE_STATUS_LABELS = {
  draft: "Brouillon",
  pending: "En attente",
  sent: "Envoyé",
  viewed: "Consulté",
  accepted: "Accepté",
  rejected: "Refusé",
  expired: "Expiré",
} as const;

export type QuoteStatus = keyof typeof QUOTE_STATUS_LABELS;

const TRANSITIONS: Record<QuoteStatus, QuoteStatus[]> = {
  draft: ["pending", "sent"],
  pending: ["draft", "sent"],
  sent: ["viewed", "accepted", "rejected", "expired"],
  viewed: ["accepted", "rejected", "expired"],
  accepted: [],
  rejected: [],
  expired: [],
};

export const canTransition = (from: QuoteStatus, to: QuoteStatus) => TRANSITIONS[from]?.includes(to) ?? false;
export const nextStatuses = (from: QuoteStatus) => TRANSITIONS[from] ?? [];

// Une version ne peut être modifiée en place que tant qu'elle n'a pas été envoyée.
export const isEditableInPlace = (s: QuoteStatus) => s === "draft" || s === "pending";
