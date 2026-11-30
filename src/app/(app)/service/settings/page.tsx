import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { parseSla } from "@/lib/service/tickets";
import { SlaForm } from "@/components/forms/service-forms";

export default function Page() {
  return <Suspense><Content /></Suspense>;
}

async function Content() {
  const { supabase, profile } = await requireSession();
  if (profile.role !== "admin") redirect("/service");
  const { data } = await supabase.from("organization_settings").select("sav_sla_hours").eq("organization_id", profile.organizationId).maybeSingle();
  return (
    <div className="max-w-3xl space-y-4">
      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
        Définissez le délai de résolution visé par priorité (en heures). Aucun délai n&apos;est imposé : sans valeur, le ticket n&apos;a pas d&apos;échéance. Les délais s&apos;appliquent aux nouveaux tickets.
      </p>
      <SlaForm hours={parseSla(data?.sav_sla_hours)} />
    </div>
  );
}
