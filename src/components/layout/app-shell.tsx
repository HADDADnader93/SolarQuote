"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Receipt, LifeBuoy, CreditCard, FileText, FolderKanban, LayoutDashboard, LogOut, Menu, Package, Settings, Sun, Users, X } from "lucide-react";
import { logout } from "@/server/actions/auth";
import { Notifications } from "./header-tools";

const NAV = [
  { href: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/customers", label: "Clients", icon: Users },
  { href: "/projects", label: "Projets", icon: FolderKanban },
  { href: "/quotes", label: "Devis", icon: FileText },
  { href: "/invoices", label: "Factures", icon: Receipt, roles: ["admin", "commercial", "accountant"] },
  { href: "/catalog", label: "Catalogue", icon: Package },
  { href: "/service", label: "SAV & tickets", icon: LifeBuoy },
  { href: "/hr", label: "RH & congés", icon: CalendarDays },
  { href: "/billing", label: "Abonnement", icon: CreditCard, roles: ["admin", "accountant"] },
  { href: "/settings", label: "Paramètres", icon: Settings, roles: ["admin"] },
] as { href: string; label: string; icon: typeof Users; roles?: string[] }[];

export function AppShell({
  user,
  brand,
  children,
}: {
  brand: { name: string; logoUrl: string | null; tagline: string | null };
  user: { name: string; role: string; roleCode: string; organization: string };
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <div className="min-h-screen lg:flex">
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 transform bg-gradient-to-b from-solar-dark to-black/90 text-white shadow-xl transition-transform lg:static lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center gap-2 border-b border-white/10 px-5">
          {brand.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logoUrl} alt="" className="h-9 max-w-[2.5rem] rounded bg-white/90 object-contain p-0.5" />
          ) : (
            <Sun className="h-6 w-6 text-white/80" aria-hidden />
          )}
          <div className="min-w-0">
            <span className="block truncate text-lg font-semibold leading-tight">{brand.name}</span>
            {brand.tagline && <span className="block truncate text-xs text-white/70">{brand.tagline}</span>}
          </div>
        </div>
        <nav className="space-y-1 px-3 py-4" aria-label="Navigation principale">
          {NAV.filter((n) => !n.roles || n.roles.includes(user.roleCode)).map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                  active ? "bg-white/15 font-medium shadow-inner" : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                {active && <span className="absolute inset-y-1.5 left-0 w-1 rounded-r-full bg-white" />}
                <Icon className="h-5 w-5 transition group-hover:scale-110" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>
      {open && <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-line bg-white/80 px-4 backdrop-blur lg:px-8">
          <button
            type="button"
            className="rounded-lg p-2 hover:bg-gray-100 lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Ouvrir le menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <p className="hidden shrink-0 text-sm font-medium text-gray-700 xl:block">{user.organization}</p>
          <div className="flex-1" />
          <div className="flex items-center gap-1 sm:gap-3">
            <Notifications />
            <div className="text-right text-sm leading-tight">
              <p className="max-w-[7rem] truncate font-medium sm:max-w-none">{user.name || "Utilisateur"}</p>
              <p className="text-xs text-gray-500">{user.role}</p>
            </div>
            <form action={logout}>
              <button type="submit" className="rounded-lg p-2 text-gray-600 hover:bg-gray-100" aria-label="Se déconnecter">
                <LogOut className="h-5 w-5" />
              </button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 space-y-6 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
