export type QuoteRow = {
  status: string;
  total_ht: number | string;
  total_cost: number | string;
  installation_type: string | null;
  created_at: string;
};

const OPEN = ["draft", "pending", "sent", "viewed"];
// Devis ayant été présentés au client : base du taux de conversion.
const SUBMITTED = ["sent", "viewed", "accepted", "rejected", "expired"];

export function computeDashboardStats(quotes: QuoteRow[]) {
  const n = (v: number | string) => Number(v) || 0;
  const count = (s: string) => quotes.filter((q) => q.status === s).length;
  const accepted = quotes.filter((q) => q.status === "accepted");
  const submitted = quotes.filter((q) => SUBMITTED.includes(q.status)).length;

  const acceptedTotal = accepted.reduce((s, q) => s + n(q.total_ht), 0);
  const acceptedCost = accepted.reduce((s, q) => s + n(q.total_cost), 0);

  const monthly = new Map<string, number>();
  accepted.forEach((q) => {
    const key = q.created_at.slice(0, 7);
    monthly.set(key, (monthly.get(key) ?? 0) + n(q.total_ht));
  });

  const byType = new Map<string, number>();
  quotes.forEach((q) => {
    const key = q.installation_type ?? "Non renseigné";
    byType.set(key, (byType.get(key) ?? 0) + 1);
  });

  return {
    total: quotes.length,
    draft: count("draft"),
    sent: count("sent"),
    accepted: accepted.length,
    rejected: count("rejected"),
    potentialRevenue: quotes.filter((q) => OPEN.includes(q.status)).reduce((s, q) => s + n(q.total_ht), 0),
    acceptedTotal,
    estimatedMargin: acceptedTotal - acceptedCost,
    conversionRate: submitted ? accepted.length / submitted : 0,
    monthlyRevenue: [...monthly].sort(([a], [b]) => a.localeCompare(b)).map(([month, revenue]) => ({ month, revenue })),
    byType: [...byType].map(([type, count]) => ({ type, count })),
  };
}
