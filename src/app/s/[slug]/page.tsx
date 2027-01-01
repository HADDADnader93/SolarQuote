import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Mail, MapPin, Phone, Sun, Zap, ShieldCheck, Wrench } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { brandCss } from "@/lib/brand/theme";
import { configFromSettings } from "@/lib/site/estimate";
import { loadBrand } from "@/server/queries/brand";
import { Estimator } from "@/components/site/estimator";

export default function SitePage(props: PageProps<"/s/[slug]">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Chargement…</p>}>
      <Site params={props.params} />
    </Suspense>
  );
}

async function Site({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const admin = createAdminClient();
  const { data: st, error } = await admin.from("organization_settings").select("*").eq("site_slug", slug.toLowerCase()).eq("site_enabled", true).maybeSingle();
  // Une erreur de base (clé de service invalide, migration absente) ne doit pas se confondre avec un site inexistant.
  if (error) throw new Error(`Site public : lecture impossible (${error.code ?? ""} ${error.message})`);
  if (!st) notFound();
  const [{ data: org }, { brand, logoUrl }] = await Promise.all([
    admin.from("organizations").select("name, email, phone, address, postal_code, city").eq("id", st.organization_id).maybeSingle(),
    loadBrand(admin, st.organization_id),
  ]);
  const name = brand.name ?? org?.name ?? "Installateur solaire";
  const services = String(st.site_services ?? "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 8);
  const cfg = configFromSettings(st);
  const icons = [Sun, Zap, ShieldCheck, Wrench];
  const address = [org?.address, [org?.postal_code, org?.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900" style={{ fontFamily: "var(--brand-font)" }}>
      <style>{brandCss(brand)}</style>
      <title>{`${name} — Installation photovoltaïque`}</title>
      <header className="sticky top-0 z-10 border-b border-line bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="h-9 max-w-[3rem] object-contain" />
            ) : (
              <Sun className="h-6 w-6 text-solar" aria-hidden />
            )}
            <span className="truncate font-semibold">{name}</span>
          </div>
          <a href="#estimation" className="shrink-0 rounded-lg bg-solar px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-solar-dark">Estimer mon projet</a>
        </div>
      </header>

      <section className="bg-gradient-to-br from-solar via-solar to-solar-dark text-white">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:py-24">
          <h1 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl">{st.site_headline || "Produisez votre propre énergie solaire"}</h1>
          {brand.tagline && <p className="mt-4 max-w-xl text-lg text-white/85">{brand.tagline}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#estimation" className="rounded-lg bg-white px-5 py-3 font-semibold text-solar-dark shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">Obtenir mon estimation</a>
            {org?.phone && <a href={`tel:${org.phone.replace(/\s/g, "")}`} className="rounded-lg border border-white/50 px-5 py-3 font-medium transition hover:bg-white/15">{org.phone}</a>}
          </div>
        </div>
      </section>

      {services.length > 0 && (
        <section className="mx-auto max-w-5xl px-4 py-12" aria-label="Nos prestations">
          <h2 className="text-2xl font-semibold">Nos prestations</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {services.map((sv, i) => {
              const Icon = icons[i % icons.length];
              return (
                <li key={sv} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-solar-soft text-solar-dark"><Icon className="h-5 w-5" aria-hidden /></span>
                  <p className="mt-3 font-medium">{sv}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section id="estimation" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-12" aria-label="Estimation">
        <h2 className="text-2xl font-semibold">Estimez votre installation</h2>
        <p className="mt-1 mb-6 text-slate-600">Quelques informations, une estimation indicative, puis un échange avec l&apos;un de nos experts.</p>
        <Estimator slug={slug.toLowerCase()} cfg={cfg} currency={st.est_currency ?? "EUR"} expertHours={st.site_expert_hours} />
      </section>

      {st.site_about && (
        <section className="mx-auto max-w-3xl px-4 pb-12" aria-label="À propos">
          <h2 className="text-2xl font-semibold">À propos</h2>
          <p className="mt-3 whitespace-pre-line text-slate-700">{st.site_about}</p>
        </section>
      )}

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-8 text-sm text-slate-600 sm:flex-row sm:flex-wrap sm:gap-6">
          <span className="font-medium text-gray-900">{name}</span>
          {address && <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4" aria-hidden />{address}</span>}
          {org?.phone && <a href={`tel:${org.phone.replace(/\s/g, "")}`} className="flex items-center gap-1.5 hover:underline"><Phone className="h-4 w-4" aria-hidden />{org.phone}</a>}
          {org?.email && <a href={`mailto:${org.email}`} className="flex items-center gap-1.5 hover:underline"><Mail className="h-4 w-4" aria-hidden />{org.email}</a>}
        </div>
      </footer>
    </div>
  );
}
