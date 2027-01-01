import Link from "next/link";
import { navFor } from "@/lib/nav";

// Grille d'applications façon écran d'accueil ; badges = éléments à traiter.
export function AppGrid({ role, badges = {} }: { role: string; badges?: Record<string, number> }) {
  const items = navFor(role).filter((n) => n.href !== "/dashboard");
  return (
    <section aria-label="Applications" className="fade-up rounded-2xl border border-line bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-[0.95rem] font-semibold text-slate-900">Applications</h2>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {items.map(({ href, label, short, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="group flex flex-col items-center gap-1.5 rounded-xl p-2 text-center transition hover:bg-gray-50">
              <span className={`relative flex h-14 w-14 items-center justify-center rounded-xl transition group-hover:bg-solar group-hover:text-white group-active:scale-95 bg-solar-soft text-solar-dark ring-1 ring-inset ring-solar/10`}>
                <Icon className="h-6 w-6" aria-hidden />
                {!!badges[href] && <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-semibold text-white">{badges[href]}</span>}
              </span>
              <span className="text-xs font-medium text-slate-700 sm:hidden">{short}</span>
              <span className="hidden text-xs font-medium text-slate-700 sm:block">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
