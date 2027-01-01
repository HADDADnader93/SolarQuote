import Link from "next/link";
import { navFor } from "@/lib/nav";

// Grille d'applications façon écran d'accueil ; badges = éléments à traiter.
export function AppGrid({ role, badges = {} }: { role: string; badges?: Record<string, number> }) {
  const items = navFor(role).filter((n) => n.href !== "/dashboard");
  return (
    <section aria-label="Applications" className="fade-up rounded-2xl border border-line bg-white p-4 shadow-sm">
      <h2 className="mb-3 flex items-center gap-2 font-semibold text-gray-800"><span className="h-4 w-1 rounded-full bg-solar" />Applications</h2>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {items.map(({ href, label, short, icon: Icon, tone }) => (
          <li key={href}>
            <Link href={href} className="group flex flex-col items-center gap-1.5 rounded-xl p-2 text-center transition hover:bg-gray-50">
              <span className={`relative flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm transition group-hover:-translate-y-0.5 group-hover:shadow-md group-active:scale-95 ${tone}`}>
                <Icon className="h-6 w-6" aria-hidden />
                {!!badges[href] && <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-semibold text-white">{badges[href]}</span>}
              </span>
              <span className="text-xs font-medium text-gray-700 sm:hidden">{short}</span>
              <span className="hidden text-xs font-medium text-gray-700 sm:block">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
