"use client";

import { CheckCircle2, Download, FileText, Send, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { createInvoiceFromQuote, saveInvoice, setInvoiceStatus } from "@/server/actions/invoices";
import type { FormState } from "@/server/actions/helpers";
import type { InvoiceStatus } from "@/lib/invoice/summary";
import { buttonCls, dangerGhostCls, ErrorBox, ghostCls, Input, SubmitButton, Textarea } from "@/components/ui/primitives";

export function CreateInvoiceButton({ quoteId }: { quoteId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <>
      <button
        type="button"
        className={buttonCls}
        disabled={pending}
        onClick={() => start(async () => setError((await createInvoiceFromQuote(quoteId))?.error))}
      >
        <FileText className="h-4 w-4" aria-hidden /> {pending ? "Création…" : "Générer la facture"}
      </button>
      {error && <p role="alert" className="w-full text-sm text-red-700">{error}</p>}
    </>
  );
}

export function InvoiceActions({ id, status }: { id: string; status: InvoiceStatus }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const run = (to: InvoiceStatus, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    start(async () => {
      const res = await setInvoiceStatus(id, to);
      setError(res.error);
      if (!res.error) router.refresh();
    });
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <a className={ghostCls} href={`/api/invoices/${id}/pdf`}><Download className="h-4 w-4" aria-hidden /> Télécharger le PDF</a>
        {status === "draft" && (
          <button type="button" className={buttonCls} disabled={pending} onClick={() => run("issued", "Émettre la facture ? Elle ne sera plus modifiable.")}>
            <Send className="h-4 w-4" aria-hidden /> Émettre la facture
          </button>
        )}
        {status === "issued" && (
          <button type="button" className={buttonCls} disabled={pending} onClick={() => run("paid")}>
            <CheckCircle2 className="h-4 w-4" aria-hidden /> Marquer comme payée
          </button>
        )}
        {(status === "draft" || status === "issued") && (
          <button type="button" className={dangerGhostCls} disabled={pending} onClick={() => run("cancelled", "Annuler cette facture ? Son numéro ne sera pas réutilisé.")}>
            <XCircle className="h-4 w-4" aria-hidden /> Annuler
          </button>
        )}
      </div>
      <ErrorBox>{error}</ErrorBox>
    </div>
  );
}

type Values = {
  issue_date: string; stamp_duty: number; advance_rate: number; financing_label: string | null; financing_amount: number;
  bank_for: string | null; delivery_text: string | null; validity_text: string | null; conditions_text: string | null;
};

export function InvoiceForm({ id, invoice, currency }: { id: string; invoice: Values; currency: string }) {
  const [state, action] = useActionState<FormState, FormData>(saveInvoice.bind(null, id), {});
  const e = state.fieldErrors ?? {};
  const v = (k: keyof Values) => (state.values?.[k] ?? invoice[k] ?? "") as string | number;
  return (
    <form action={action} className="space-y-4">
      <ErrorBox>{state.error}</ErrorBox>
      {state.message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{state.message}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Date de la facture" name="issue_date" type="date" required defaultValue={v("issue_date")} error={e.issue_date} />
        <Input label={`Droit de timbre (${currency})`} name="stamp_duty" type="number" step="0.001" min="0" required defaultValue={v("stamp_duty")} error={e.stamp_duty} hint="À renseigner selon la réglementation applicable ; 0 si non concerné." />
        <Input label="Avance (%)" name="advance_rate" type="number" step="0.01" min="0" max="100" required defaultValue={v("advance_rate")} error={e.advance_rate} hint="0 pour ne pas afficher d'avance." />
        <Input label="Banque / organisme, « pour le compte de »" name="bank_for" defaultValue={v("bank_for")} error={e.bank_for} hint="Facultatif, par exemple pour une facturation via un financeur." />
        <Input label="Financement (organisme)" name="financing_label" defaultValue={v("financing_label")} error={e.financing_label} />
        <Input label={`Montant financé (${currency})`} name="financing_amount" type="number" step="0.001" min="0" required defaultValue={v("financing_amount")} error={e.financing_amount} />
      </div>
      <Textarea label="Délais de livraison" name="delivery_text" defaultValue={v("delivery_text")} error={e.delivery_text} />
      <Textarea label="Validité de l'offre" name="validity_text" defaultValue={v("validity_text")} error={e.validity_text} />
      <Textarea label="Conditions" name="conditions_text" rows={4} defaultValue={v("conditions_text")} error={e.conditions_text} />
      <SubmitButton>Enregistrer</SubmitButton>
    </form>
  );
}
