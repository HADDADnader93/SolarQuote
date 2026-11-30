export const KINDS = { incident: "Incident", maintenance: "Maintenance", warranty: "Garantie", question: "Question" } as const;
export const PRIORITIES = { low: "Basse", normal: "Normale", high: "Haute", urgent: "Urgente" } as const;
export const STATUSES = {
  open: "Ouvert",
  assigned: "Assigné",
  in_progress: "En cours",
  waiting_customer: "En attente client",
  resolved: "Résolu",
  closed: "Clôturé",
} as const;
export const INTERVENTION_STATUS = { planned: "Planifiée", done: "Réalisée", cancelled: "Annulée" } as const;

export type Kind = keyof typeof KINDS;
export type Priority = keyof typeof PRIORITIES;
export type Status = keyof typeof STATUSES;

export const isFinal = (s: string) => s === "resolved" || s === "closed";

export type SlaConfig = Partial<Record<Priority, number>>;

// Délais cibles configurés par l'entreprise (heures) ; aucune valeur par défaut n'est présumée.
export function parseSla(raw: unknown): SlaConfig {
  const out: SlaConfig = {};
  if (raw && typeof raw === "object") {
    for (const p of Object.keys(PRIORITIES) as Priority[]) {
      const v = (raw as Record<string, unknown>)[p];
      if (typeof v === "number" && Number.isFinite(v) && v > 0 && v <= 24 * 365) out[p] = v;
    }
  }
  return out;
}

export function dueAt(from: Date, priority: Priority, sla: SlaConfig): Date | null {
  const h = sla[priority];
  return h ? new Date(from.getTime() + h * 3600_000) : null;
}

export function isOverdue(t: { status: string; due_at: string | null }, now = new Date()) {
  return !!t.due_at && !isFinal(t.status) && new Date(t.due_at) < now;
}

export const ticketRef = (n: number) => `SAV-${String(n).padStart(4, "0")}`;

export function avgResolutionHours(tickets: { created_at: string; resolved_at: string | null }[]): number | null {
  const done = tickets.filter((t) => t.resolved_at);
  if (!done.length) return null;
  const total = done.reduce((a, t) => a + (Date.parse(t.resolved_at!) - Date.parse(t.created_at)), 0);
  return Math.round((total / done.length / 3600_000) * 10) / 10;
}

export const EVENT_LABELS = (e: { event: string; detail: Record<string, string | null> }, who: (id: string | null) => string) => {
  if (e.event === "created") return "Ticket créé";
  if (e.event === "status") return `Statut : ${STATUSES[e.detail.from as Status] ?? e.detail.from} → ${STATUSES[e.detail.to as Status] ?? e.detail.to}`;
  if (e.event === "priority") return `Priorité : ${PRIORITIES[e.detail.from as Priority] ?? e.detail.from} → ${PRIORITIES[e.detail.to as Priority] ?? e.detail.to}`;
  if (e.event === "assigned") return e.detail.to ? `Assigné à ${who(e.detail.to)}` : "Assignation retirée";
  return e.event;
};

const TZ = "Europe/Paris";

// Les dates saisies (datetime-local) sont interprétées à l'heure de Paris, indépendamment du fuseau du serveur.
export function parisToDate(local: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(guess));
  const g = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asParis = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"));
  const date = new Date(guess - (asParis - guess));
  return Number.isNaN(date.getTime()) ? null : date;
}

export const fmtDateTime = (iso: string) => new Date(iso).toLocaleString("fr-FR", { timeZone: TZ, dateStyle: "short", timeStyle: "short" });
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { timeZone: TZ });
