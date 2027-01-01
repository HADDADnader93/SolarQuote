"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { STATUSES, PRIORITIES } from "@/lib/service/tickets";

const sel = "rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-sm transition focus:border-solar focus:outline-none focus:ring-2 focus:ring-solar/25";

export function ServiceFilters({ people }: { people: { value: string; label: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(sp.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  return (
    <div className={`flex flex-wrap items-center gap-2 transition-opacity ${pending ? "opacity-60" : ""}`} role="group" aria-label="Filtres">
      <select value={sp.get("status") || "active"} onChange={(e) => set("status", e.target.value)} className={sel} aria-label="Statut">
        <option value="active">Actifs</option>
        <option value="all">Tous</option>
        {Object.entries(STATUSES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <select value={sp.get("priority") ?? ""} onChange={(e) => set("priority", e.target.value)} className={sel} aria-label="Priorité">
        <option value="">Toutes priorités</option>
        {Object.entries(PRIORITIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <select value={sp.get("assignee") ?? ""} onChange={(e) => set("assignee", e.target.value)} className={sel} aria-label="Assigné">
        <option value="">Tous</option>
        <option value="me">Mes tickets</option>
        <option value="none">Non assignés</option>
        {people.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
      </select>
      {(sp.get("priority") || sp.get("assignee") || (sp.get("status") && sp.get("status") !== "active")) && (
        <button type="button" onClick={() => start(() => router.replace(pathname, { scroll: false }))} className="text-sm text-slate-500 underline hover:text-slate-700">Réinitialiser</button>
      )}
    </div>
  );
}
