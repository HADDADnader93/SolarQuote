export const CONTRACTS = {
  cdi: "CDI",
  cdd: "CDD",
  apprenticeship: "Alternance",
  internship: "Stage",
  freelance: "Freelance / prestataire",
  other: "Autre",
} as const;
export type Contract = keyof typeof CONTRACTS;

export const LEAVE_STATUS = {
  pending: "En attente",
  approved: "Approuvée",
  rejected: "Refusée",
  cancelled: "Annulée",
} as const;
export type LeaveStatus = keyof typeof LEAVE_STATUS;

const iso = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

// Jours ouvrés lundi-vendredi, bornes incluses (jours fériés non déduits) : identique à business_days() en SQL.
export function businessDays(start: string, end: string): number {
  if (!iso(start) || !iso(end) || end < start) return 0;
  let n = 0;
  for (let t = Date.parse(start); t <= Date.parse(end); t += 86400000) {
    const d = new Date(t).getUTCDay();
    if (d !== 0 && d !== 6) n++;
  }
  return n;
}

export type Balance = { allowance: number | null; used: number; pending: number; remaining: number | null };

export function computeBalance(allowance: number | null, requests: { days: number; status: string }[]): Balance {
  const sum = (st: string) => requests.filter((r) => r.status === st).reduce((a, r) => a + Number(r.days), 0);
  const used = sum("approved");
  const pending = sum("pending");
  return { allowance, used, pending, remaining: allowance == null ? null : allowance - used - pending };
}

export const REQUEST_ERRORS: Record<string, string> = {
  overlap: "Ces dates chevauchent une autre demande.",
  "insufficient balance": "Solde insuffisant pour ce type de congé.",
  "no working day": "La période ne contient aucun jour ouvré.",
  "split across years": "Une demande ne peut pas couvrir deux années : faites-en une par année.",
  "invalid dates": "Dates invalides.",
  "invalid leave type": "Type de congé invalide.",
  forbidden: "Action non autorisée.",
  "not pending": "Cette demande a déjà été traitée.",
  "cannot cancel": "Cette demande ne peut plus être annulée.",
};
export const leaveError = (msg?: string) => (msg && REQUEST_ERRORS[msg]) || "Opération impossible, réessayez.";
