"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, FolderKanban, Home, LifeBuoy, LogOut, Sun } from "lucide-react";
import { logout } from "@/server/actions/auth";

const NAV = [
  { href: "/portal", label: "Accueil", icon: Home, exact: true },
  { href: "/portal/quotes", label: "Mes devis", icon: FileText },
  { href: "/portal/projects", label: "Mes projets", icon: FolderKanban },
  { href: "/portal/tickets", label: "Assistance", icon: LifeBuoy },
];

export function PortalNav({ brand, customer }: { brand: { name: string; logoUrl: string | null; tagline: string | null }; customer: string }) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-white/80 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <div className="flex items-center gap-2">
          {brand.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logoUrl} alt="" className="h-9 max-w-[3rem] object-contain" />
          ) : (
            <Sun className="h-6 w-6 text-solar" aria-hidden />
          )}
          <div className="leading-tight">
            <p className="font-semibold text-solar-dark">{brand.name}</p>
            {brand.tagline && <p className="text-xs text-slate-500">{brand.tagline}</p>}
          </div>
        </div>
        <nav className="order-last flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto sm:flex-1" aria-label="Navigation">
          {NAV.map(({ href, label, icon: Icon, exact }) => {
            const active = exact ? pathname === href : pathname.startsWith(href);
            return (
              <Link key={href} href={href} className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm transition ${active ? "bg-solar-soft font-medium text-solar-dark" : "text-slate-600 hover:bg-gray-100"}`}>
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-sm text-slate-600 sm:block">{customer}</span>
          <form action={logout}>
            <button type="submit" className="rounded-lg p-2 text-slate-600 hover:bg-gray-100" aria-label="Se déconnecter">
              <LogOut className="h-5 w-5" />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
