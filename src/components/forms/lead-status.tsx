"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setLeadStatus } from "@/server/actions/site";

export const LEAD_STATUS: Record<string, string> = { new: "Nouvelle", contacted: "Contactée", scheduled: "RDV fixé", closed: "Clôturée" };

export function LeadStatus({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  const router = useRouter();
  return (
    <div>
      <select
        aria-label="Statut de la demande"
        value={status}
        disabled={pending}
        onChange={(e) => start(async () => { const r = await setLeadStatus(id, e.target.value); setErr(r.error); router.refresh(); })}
        className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${status === "new" ? "border-solar bg-solar-soft text-solar-dark" : "border-line bg-white"}`}
      >
        {Object.entries(LEAD_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      {err && <p role="alert" className="mt-1 text-xs text-red-600">{err}</p>}
    </div>
  );
}
