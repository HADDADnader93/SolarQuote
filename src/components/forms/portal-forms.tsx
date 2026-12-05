"use client";

import { useActionState, useState, useTransition } from "react";
import { addPortalComment, createPortalTicket, inviteCustomer, removeCustomerAccess, resendCustomerAccess, respondToQuote, setCustomerAccess } from "@/server/actions/portal";
import type { FormState } from "@/server/actions/helpers";
import { KINDS } from "@/lib/service/tickets";
import { ErrorBox, Input, Select, SubmitButton, Textarea } from "@/components/ui/primitives";

function Msg({ s }: { s: FormState }) {
  return (
    <>
      <ErrorBox>{s.error}</ErrorBox>
      {s.message && <p role="status" className="text-sm text-green-700">{s.message}</p>}
    </>
  );
}

export function QuoteResponse({ quoteId }: { quoteId: string }) {
  const [state, action] = useActionState<FormState, FormData>(respondToQuote.bind(null, quoteId), {});
  return (
    <form
      action={action}
      className="space-y-3"
      onSubmit={(e) => {
        const decision = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value;
        const ok = confirm(decision === "accept" ? "Accepter ce devis ? Votre réponse sera transmise à votre interlocuteur." : "Refuser ce devis ?");
        if (!ok) e.preventDefault();
      }}
    >
      <Msg s={state} />
      <Textarea label="Commentaire (facultatif)" name="comment" rows={3} maxLength={2000} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" name="decision" value="accept" className="rounded-lg bg-solar px-4 py-2 text-sm font-semibold text-white hover:bg-solar-dark">Accepter le devis</button>
        <button type="submit" name="decision" value="reject" className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50">Refuser</button>
      </div>
    </form>
  );
}

export function PortalTicketForm({ projects }: { projects: { value: string; label: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(createPortalTicket, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4 rounded-xl border border-line bg-white p-5 shadow-sm">
      <Msg s={state} />
      <Input label="Objet" name="title" required maxLength={200} error={e.title} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Type de demande" name="kind" defaultValue="incident" options={Object.entries(KINDS).map(([value, label]) => ({ value, label }))} error={e.kind} />
        <Select label="Projet concerné" name="project_id" placeholder={projects.length ? "— Aucun —" : "Aucun projet pour le moment"} disabled={!projects.length} hint={!projects.length ? "Vos projets apparaîtront ici dès que votre installateur les aura créés." : undefined} options={projects} error={e.project_id} />
      </div>
      <Textarea label="Description" name="description" rows={5} maxLength={4000} error={e.description} />
      <SubmitButton>Envoyer ma demande</SubmitButton>
    </form>
  );
}

export function PortalCommentForm({ ticketId }: { ticketId: string }) {
  const [state, action] = useActionState<FormState, FormData>(addPortalComment.bind(null, ticketId), {});
  return (
    <form action={action} className="space-y-2" key={state.message}>
      <Msg s={state} />
      <Textarea label="Votre message" name="body" rows={3} required maxLength={4000} error={state.fieldErrors?.body} />
      <SubmitButton>Envoyer</SubmitButton>
    </form>
  );
}

// Côté équipe : gérer l'accès au portail depuis la fiche client.
export function CustomerAccess({ customerId, email, account }: { customerId: string; email: string | null; account: { email: string; is_active: boolean } | null }) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<FormState>({});
  const run = (fn: () => Promise<FormState>, confirmText?: string) => {
    if (confirmText && !confirm(confirmText)) return;
    start(async () => setState(await fn()));
  };
  const btn = "rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-60";
  return (
    <div className="space-y-3 text-sm">
      <Msg s={state} />
      {!account ? (
        <>
          <p className="text-gray-600">
            {email ? <>Le client recevra une invitation à <strong>{email}</strong> pour consulter ses devis, ses projets et ouvrir des demandes d&apos;assistance.</> : "Renseignez une adresse e-mail sur la fiche client pour pouvoir l'inviter."}
          </p>
          <button type="button" disabled={pending || !email} className={btn} onClick={() => run(() => inviteCustomer(customerId))}>{pending ? "Envoi…" : "Inviter sur le portail"}</button>
        </>
      ) : (
        <>
          <p>
            Compte : <strong>{account.email}</strong> · {account.is_active ? <span className="text-green-700">accès actif</span> : <span className="text-orange-700">accès suspendu</span>}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={pending || !account.is_active} className={btn} onClick={() => run(() => resendCustomerAccess(customerId))}>Renvoyer le lien d&apos;accès</button>
            <button type="button" disabled={pending} className={btn} onClick={() => run(() => setCustomerAccess(customerId, !account.is_active))}>
              {account.is_active ? "Suspendre l'accès" : "Réactiver l'accès"}
            </button>
            <button type="button" disabled={pending} className={btn} onClick={() => run(() => removeCustomerAccess(customerId), "Supprimer le compte de ce client ? Il devra être invité à nouveau.")}>Supprimer le compte</button>
          </div>
        </>
      )}
    </div>
  );
}
