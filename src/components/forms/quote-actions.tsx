"use client";

import { CheckCircle2, Copy, Download, FolderPlus, MoreHorizontal, Send, Trash2, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { changeQuoteStatus, convertQuoteToProject, deleteQuote, duplicateQuote } from "@/server/actions/quotes";
import { sendQuoteEmail } from "@/server/actions/quote-email";
import type { QuoteStatus } from "@/lib/quote/status";
import Link from "next/link";
import { CreateInvoiceButton } from "./invoice-forms";
import { buttonCls, ghostCls } from "@/components/ui/primitives";

type Props = {
  quoteId: string;
  status: QuoteStatus;
  next: QuoteStatus[];
  canWrite: boolean;
  version: number;
  customerEmail?: string | null;
  converted: boolean;
  portal: "active" | "none" | "suspended";
  invoiceId?: string | null;
  canInvoice?: boolean;
};

const menuCls = "flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition hover:bg-gray-50 disabled:opacity-60";

export function QuoteActions({ quoteId, status, next, canWrite, version, customerEmail, converted, portal, invoiceId, canInvoice }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string; warn?: boolean } | null>(null);
  const [mail, setMail] = useState(false);
  const [menu, setMenu] = useState(false);
  const [to, setTo] = useState(customerEmail ?? "");
  const [body, setBody] = useState("");
  const [invite, setInvite] = useState(true);

  const run = (fn: () => Promise<{ error?: string; warning?: string } | void>, ok?: string, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    start(async () => {
      const res = await fn();
      if (res?.error) setMsg({ ok: false, text: res.error });
      else if (res?.warning) {
        setMsg({ ok: true, warn: true, text: res.warning });
        router.refresh();
      } else {
        setMsg(ok ? { ok: true, text: ok } : null);
        router.refresh();
      }
    });
  };

  // Les statuts « Consulté » et « Expiré » sont automatiques ; seuls les cas hors application restent manuels.
  const MANUAL: Partial<Record<QuoteStatus, [string, string]>> = {
    accepted: ["Enregistrer l'accord du client (reçu hors application)", "Marquer ce devis comme accepté ? Il ne sera plus modifiable."],
    rejected: ["Enregistrer le refus du client", "Marquer ce devis comme refusé ?"],
  };
  const manual = next.filter((s) => MANUAL[s]).map((s) => [s, MANUAL[s]![0], MANUAL[s]![1]] as const);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {canWrite && status !== "rejected" && status !== "expired" && (
          <button type="button" className={buttonCls} onClick={() => setMail((m) => !m)}>
            <Send className="h-4 w-4" aria-hidden />
            {status === "draft" || status === "pending" ? "Envoyer au client" : "Renvoyer au client"}
          </button>
        )}
        {canWrite && status === "accepted" && !converted && (
          <button type="button" disabled={pending} className={buttonCls} onClick={() => run(() => convertQuoteToProject(quoteId), "Projet passé en cours.")}>
            <FolderPlus className="h-4 w-4" aria-hidden /> Transformer en projet
          </button>
        )}
        {status === "accepted" && invoiceId && <Link className={buttonCls} href={`/invoices/${invoiceId}`}>Voir la facture</Link>}
        {status === "accepted" && !invoiceId && canInvoice && <CreateInvoiceButton quoteId={quoteId} />}
        <a className={ghostCls} href={`/api/quotes/${quoteId}/pdf?v=${version}`}>
          <Download className="h-4 w-4" aria-hidden /> Télécharger le PDF
        </a>
        {canWrite && (
          <div className="relative ml-auto">
            <button type="button" className={ghostCls} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
              <MoreHorizontal className="h-4 w-4" aria-hidden /> Plus d&apos;actions
            </button>
            {menu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} aria-hidden />
                <div role="menu" className="absolute right-0 z-20 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-line bg-white py-1 shadow-xl" onClick={() => setMenu(false)}>
                  <button type="button" role="menuitem" disabled={pending} className={menuCls} onClick={() => run(() => duplicateQuote(quoteId))}>
                    <Copy className="h-4 w-4 shrink-0 text-gray-500" aria-hidden /><span>Dupliquer le devis</span>
                  </button>
                  {manual.map(([s, label, confirmText]) => (
                    <button key={s} type="button" role="menuitem" disabled={pending} className={menuCls} onClick={() => run(() => changeQuoteStatus(quoteId, s), undefined, confirmText)}>
                      {s === "accepted" ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden /> : <XCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden />}
                      <span>{label}</span>
                    </button>
                  ))}
                  {status === "draft" && (
                    <>
                      <div className="my-1 border-t border-line" />
                      <button type="button" role="menuitem" disabled={pending} className={`${menuCls} text-red-700 hover:bg-red-50`} onClick={() => run(() => deleteQuote(quoteId), undefined, "Supprimer définitivement ce brouillon ?")}>
                        <Trash2 className="h-4 w-4 shrink-0" aria-hidden /><span>Supprimer le brouillon</span>
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {mail && (
        <form
          className="space-y-3 rounded-xl border border-line bg-gray-50/70 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const r = await sendQuoteEmail(quoteId, { to, message: body, invite: portal === "none" && invite });
              if (!r.error) setMail(false);
              return r;
            }, "E-mail envoyé.");
          }}
        >
          <label className="block text-sm">Destinataire
            <input type="email" required value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 shadow-sm focus:border-solar focus:outline-none focus:ring-2 focus:ring-solar/25" />
          </label>
          <label className="block text-sm">Message (optionnel)
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 shadow-sm focus:border-solar focus:outline-none focus:ring-2 focus:ring-solar/25" />
          </label>
          {portal === "active" && <p className="text-xs text-green-700">Le client a un espace client : l&apos;e-mail contiendra un lien pour consulter, accepter ou refuser le devis.</p>}
          {portal === "none" && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={invite} onChange={(e) => setInvite(e.target.checked)} className="mt-1" />
              <span>Inviter le client sur son espace client (un e-mail d&apos;invitation distinct lui est envoyé ; le devis lui sera accessible dès réception)</span>
            </label>
          )}
          {portal === "suspended" && <p className="text-xs text-orange-700">L&apos;accès du client à son espace est suspendu : l&apos;e-mail ne contiendra pas de lien.</p>}
          <button type="submit" disabled={pending} className={buttonCls}><Send className="h-4 w-4" aria-hidden />{pending ? "Envoi…" : "Envoyer le devis"}</button>
          <p className="text-xs text-gray-500">Le PDF de la version {version} est joint. Un devis non envoyé passe au statut « Envoyé » et se verrouille.</p>
        </form>
      )}
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.warn ? "rounded-lg bg-amber-50 p-2 text-amber-800" : msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.text}</p>}
    </div>
  );
}
