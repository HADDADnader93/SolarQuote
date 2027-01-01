import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { Card, Empty, PageHeader } from "@/components/ui/layout-bits";
import { LeadStatus } from "@/components/forms/lead-status";
import type { Estimate } from "@/lib/site/estimate";

export default function Page() {
  return <Suspense fallback={<p className="text-sm text-slate-500">Chargement…</p>}><Content /></Suspense>;
}

const SLOTS: Record<string, string> = { morning: "Matin", afternoon: "Après-midi", evening: "Fin de journée" };

async function Content() {
  const { supabase, profile } = await requireSession();
  if (!["admin", "commercial"].includes(profile.role)) redirect("/dashboard");
  const [{ data }, { data: st }] = await Promise.all([
    supabase.from("leads").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("organization_settings").select("site_slug, site_enabled, est_currency").eq("organization_id", profile.organizationId).maybeSingle(),
  ]);
  const cur = st?.est_currency ?? "EUR";
  const money = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n);
  return (
    <div className="space-y-4">
      <PageHeader title="Demandes du site" subtitle="Estimations et demandes de rendez-vous reçues depuis votre site web" />
      {!st?.site_enabled && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Votre site n&apos;est pas publié. Activez-le dans Paramètres › Site web.</p>}
      {!data?.length ? <Empty>Aucune demande pour le moment.</Empty> : (
        <ul className="space-y-3">
          {data.map((l) => {
            const est = l.estimate as Estimate | null;
            return (
              <li key={l.id}>
                <Card>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{l.name}</p>
                      <p className="text-sm text-slate-600"><a className="hover:underline" href={`mailto:${l.email}`}>{l.email}</a>{l.phone && <> · <a className="hover:underline" href={`tel:${l.phone}`}>{l.phone}</a></>}</p>
                      <p className="text-xs text-slate-500">Reçue le {new Date(l.created_at).toLocaleDateString("fr-FR")}{l.city && ` · ${l.postal_code ?? ""} ${l.city}`}</p>
                    </div>
                    <LeadStatus id={l.id} status={l.status} />
                  </div>
                  <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                    <div><dt className="inline text-slate-500">Rendez-vous souhaité : </dt><dd className="inline font-medium">{[l.preferred_date && new Date(l.preferred_date).toLocaleDateString("fr-FR"), SLOTS[l.preferred_slot ?? ""]].filter(Boolean).join(" · ") || "à convenir"}</dd></div>
                    <div><dt className="inline text-slate-500">Consommation : </dt><dd className="inline font-medium">{l.annual_kwh ? `${l.annual_kwh} kWh/an` : l.monthly_bill ? `${money(Number(l.monthly_bill))}/mois` : "—"}</dd></div>
                    <div><dt className="inline text-slate-500">Site : </dt><dd className="inline font-medium">{[l.area_m2 && `${l.area_m2} m²`, l.roof_type, l.orientation].filter(Boolean).join(" · ") || "—"}</dd></div>
                    {est && <div><dt className="inline text-slate-500">Estimation : </dt><dd className="inline font-medium">{est.kwc} kWc · {money(est.cost)} · {money(est.annualSavings)}/an</dd></div>}
                  </dl>
                  {l.message && <p className="mt-2 rounded-lg bg-gray-50 p-3 text-sm">{l.message}</p>}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
