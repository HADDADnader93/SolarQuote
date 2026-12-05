"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { changeQuoteStatus, convertQuoteToProject, deleteQuote, duplicateQuote } from "@/server/actions/quotes";
import { sendQuoteEmail } from "@/server/actions/quote-email";
import type { QuoteStatus } from "@/lib/quote/status";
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
};

const menuCls = "block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-gray-50 disabled:opacity-60";

export function QuoteActions({ quoteId, status, next, canWrite, version, customerEmail, converted, portal }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [mail, setMail] = useState(false);
  const [to, setTo] = useState(customerEmail ?? "");
  const [body, setBody] = useState("");
  const [invite, setInvite] = useState(true);

  const run = (fn: () => Promise<{ error?: string } | void>, ok?: string, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    start(async () => {
      const res = await fn();
      if (res?.error) setMsg({ ok: false, text: res.error });
      else {
        setMsg(ok ? { ok: true, text: ok } : null);
        router.refresh();
      }
    });
  };

  // Les statuts « Consulté » et « Expiré » sont automatiques ; seuls les cas hors application restent manuels.
  const MANUAL: Partial<Record<QuoteStatus, [string, string]>> = {
    sent: ["Enregistrer comme envoyé (remis en main propre, courrier…)", "Enregistrer ce devis comme envoyé ? Cette version sera verrouillée : toute modification créera une nouvelle version."],
    accepted: ["Enregistrer l'accord du client (reçu hors application)", "Marquer ce devis comme accepté ? Il ne sera plus modifiable."],
    rejected: ["Enregistrer le refus du client", "Marquer ce devis comme refusé ?"],
  };
  const manual = next.filter((s) => MANUAL[s]).map((s) => [s, MANUAL[s]![0], MANUAL[s]![1]] as const);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {canWrite && status !== "rejected" && status !== "expired" && (
          <button type="button" className={buttonCls} onClick={() => setMail((m) => !m)}>
            {status === "draft" || status === "pending" ? "Envoyer au client" : "Renvoyer au client"}
          </button>
        )}
        {canWrite && status === "accepted" && !converted && (
          <button type="button" disabled={pending} className={buttonCls} onClick={() => run(() => convertQuoteToProject(quoteId), "Projet passé en cours.")}>Transformer en projet</button>
        )}
        <a className={ghostCls} href={`/api/quotes/${quoteId}/pdf?v=${version}`}>Télécharger le PDF</a>
        {canWrite && (
          <details className="relative">
            <summary className={`${ghostCls} cursor-pointer list-none`}>Plus d&apos;actions ▾</summary>
            <div className="absolute right-0 z-10 mt-1 w-72 space-y-1 rounded-lg border border-line bg-white p-1 shadow-lg" onClick={(e) => e.currentTarget.parentElement?.removeAttribute("open")}>
              <button type="button" disabled={pending} className={menuCls} onClick={() => run(() => duplicateQuote(quoteId))}>Dupliquer le devis</button>
              {manual.map(([s, label, confirmText]) => (
                <button key={s} type="button" disabled={pending} className={menuCls} onClick={() => run(() => changeQuoteStatus(quoteId, s), undefined, confirmText)}>{label}</button>
              ))}
              {status === "draft" && (
                <button type="button" disabled={pending} className={`${menuCls} text-red-700`} onClick={() => run(() => deleteQuote(quoteId), undefined, "Supprimer définitivement ce brouillon ?")}>Supprimer le brouillon</button>
              )}
            </div>
          </details>
        )}
      </div>

      {mail && (
        <form
          className="space-y-2 rounded-lg border border-line bg-gray-50 p-3"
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
            <input type="email" required value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 w-full rounded-lg border border-line px-3 py-2" />
          </label>
          <label className="block text-sm">Message (optionnel)
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-line px-3 py-2" />
          </label>
          {portal === "active" && <p className="text-xs text-green-700">Le client a un espace client : l&apos;e-mail contiendra un lien pour consulter, accepter ou refuser le devis.</p>}
          {portal === "none" && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={invite} onChange={(e) => setInvite(e.target.checked)} className="mt-1" />
              <span>Inviter le client sur son espace client (un e-mail d&apos;invitation distinct lui est envoyé ; le devis lui sera accessible dès réception)</span>
            </label>
          )}
          {portal === "suspended" && <p className="text-xs text-orange-700">L&apos;accès du client à son espace est suspendu : l&apos;e-mail ne contiendra pas de lien.</p>}
          <button type="submit" disabled={pending} className="rounded-lg bg-solar px-4 py-2 text-sm font-semibold text-white hover:bg-solar-dark disabled:opacity-60">{pending ? "Envoi…" : "Envoyer le devis"}</button>
          <p className="text-xs text-gray-500">Le PDF de la version {version} est joint. Un devis non envoyé passe au statut « Envoyé » et se verrouille.</p>
        </form>
      )}
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.text}</p>}
    </div>
  );
}
