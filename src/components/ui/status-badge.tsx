import { INVOICE_STATUS_LABELS, type InvoiceStatus } from "@/lib/invoice/summary";
import { QUOTE_STATUS_LABELS, type QuoteStatus } from "@/lib/quote/status";

const TONE: Record<QuoteStatus, string> = {
  draft: "bg-gray-100 text-slate-700",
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

const TICKET_TONE: Record<string, string> = {
  open: "bg-sky-100 text-sky-800",
  assigned: "bg-indigo-100 text-indigo-800",
  in_progress: "bg-amber-100 text-amber-800",
  waiting_customer: "bg-purple-100 text-purple-800",
  resolved: "bg-emerald-100 text-emerald-800",
  closed: "bg-gray-100 text-slate-600",
};
const PRIO_TONE: Record<string, string> = {
  low: "bg-gray-100 text-slate-600",
  normal: "bg-sky-100 text-sky-800",
  high: "bg-amber-100 text-amber-800",
  urgent: "bg-rose-100 text-rose-700",
};

export function Pill({ tone, children }: { tone?: string; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${tone ?? "bg-gray-100 text-slate-700"}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {children}
    </span>
  );
}

export const TicketStatusPill = ({ status, label }: { status: string; label: string }) => <Pill tone={TICKET_TONE[status]}>{label}</Pill>;
export const PriorityPill = ({ priority, label }: { priority: string; label: string }) => <Pill tone={PRIO_TONE[priority]}>{label}</Pill>;

const INVOICE_TONE: Record<string, string> = {
  draft: "bg-gray-100 text-slate-700",
  issued: "bg-blue-100 text-blue-800",
  paid: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-700",
};

export function InvoiceBadge({ status }: { status: string }) {
  return <Pill tone={INVOICE_TONE[status]}>{INVOICE_STATUS_LABELS[status as InvoiceStatus] ?? status}</Pill>;
}
