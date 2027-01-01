// En-tête d'accueil : sobre, une seule ligne de contexte et les actions principales.
export function SolarHero({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <section className="fade-up flex flex-wrap items-end justify-between gap-4 rounded-xl border border-line bg-white p-5 shadow-xs sm:p-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </section>
  );
}
