"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CreditCard, FileText, FolderKanban, LayoutDashboard, LogOut, Menu, Package, Settings, Sun, Users, X } from "lucide-react";
import { logout } from "@/server/actions/auth";
import { GlobalSearch, Notifications } from "./header-tools";

const NAV = [
  { href: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/customers", label: "Clients", icon: Users },
  { href: "/projects", label: "Projets", icon: FolderKanban },
  { href: "/quotes", label: "Devis", icon: FileText },
  { href: "/catalog", label: "Catalogue", icon: Package },
  { href: "/billing", label: "Abonnement", icon: CreditCard, roles: ["admin", "accountant"] },
  { href: "/settings", label: "Paramètres", icon: Settings, roles: ["admin"] },
] as { href: string; label: string; icon: typeof Users; roles?: string[] }[];

export function AppShell({
  user,
  children,
}: {
  user: { name: string; role: string; roleCode: string; organization: string };
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <div className="min-h-screen lg:flex">
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 transform bg-solar-dark text-white transition-transform lg:static lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center gap-2 px-5">
          <Sun className="h-6 w-6 text-green-300" aria-hidden />
          <span className="text-lg font-semibold">SolarQuote</span>
        </div>
        <nav className="space-y-1 px-3 py-4" aria-label="Navigation principale">
          {NAV.filter((n) => !n.roles || n.roles.includes(user.roleCode)).map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
                  active ? "bg-white/15 font-medium" : "text-green-100 hover:bg-white/10"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>
      {open && <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-line bg-white px-4 lg:px-8">
          <button
            type="button"
            className="rounded-lg p-2 hover:bg-gray-100 lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Ouvrir le menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <p className="hidden shrink-0 text-sm font-medium text-gray-700 xl:block">{user.organization}</p>
          <div className="mx-2 flex-1 lg:mx-6">
            <GlobalSearch />
          </div>
          <div className="flex items-center gap-1 sm:gap-3">
            <Notifications />
            <div className="text-right text-sm leading-tight">
              <p className="font-medium">{user.name || "Utilisateur"}</p>
              <p className="text-xs text-gray-500">{user.role}</p>
            </div>
            <form action={logout}>
              <button type="submit" className="rounded-lg p-2 text-gray-600 hover:bg-gray-100" aria-label="Se déconnecter">
                <LogOut className="h-5 w-5" />
              </button>
            </form>
          </div>
        </header>
        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
