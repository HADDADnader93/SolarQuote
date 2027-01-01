import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { ActiveToggle, LeaveTypeForm } from "@/components/forms/hr-forms";

export default function Page() {
  return <Suspense><Content /></Suspense>;
}

async function Content() {
  const { supabase, profile } = await requireSession();
  if (profile.role !== "admin") redirect("/hr");
  const { data } = await supabase.from("leave_types").select("id, name, color, annual_days, is_active").order("name");
  return (
    <div className="max-w-3xl space-y-4">
      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
        Aucun droit à congés n&apos;est présumé : renseignez vos propres règles (convention collective, contrat, politique interne). Laisser « Jours / an » vide = illimité.
      </p>
      <LeaveTypeForm />
      {(data ?? []).map((t) => (
        <div key={t.id} className="space-y-2">
          <LeaveTypeForm type={{ ...t, annual_days: t.annual_days == null ? null : Number(t.annual_days) }} />
          <div className="flex items-center gap-2 text-sm text-slate-600">{t.is_active ? "Actif" : "Désactivé"} <ActiveToggle id={t.id} active={t.is_active} kind="type" /></div>
        </div>
      ))}
    </div>
  );
}
