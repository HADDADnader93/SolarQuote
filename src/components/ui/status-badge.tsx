import { QUOTE_STATUS_LABELS, type QuoteStatus } from "@/lib/quote/status";

const TONE: Record<QuoteStatus, string> = {
  draft: "bg-gray-100 text-gray-700",
  pending: "bg-amber-100 text-amber-800",
  sent: "bg-blue-100 text-blue-800",
  viewed: "bg-indigo-100 text-indigo-800",
  accepted: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  expired: "bg-orange-100 text-orange-800",
};

export function StatusBadge({ status }: { status: string }) {
  const s = status as QuoteStatus;
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE[s] ?? TONE.draft}`}><span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />{QUOTE_STATUS_LABELS[s] ?? status}</span>;
}
