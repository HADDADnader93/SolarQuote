"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, LogOut, PanelLeftClose, PanelLeftOpen, Sun, X } from "lucide-react";
import { logout } from "@/server/actions/auth";
import { navFor } from "@/lib/nav";
import { Notifications } from "./header-tools";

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
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();

  const items = navFor(user.roleCode);
  const bottom = items.filter((n) => ["/dashboard", "/quotes", "/customers"].includes(n.href));
  const moreActive = !bottom.some((n) => pathname.startsWith(n.href));
  return (
    <div className="min-h-screen lg:flex">
      <aside className={`sticky top-0 hidden h-screen shrink-0 border-r border-line bg-white text-slate-700 transition-all lg:block ${collapsed ? "w-[4.5rem]" : "w-64"}`}>
        <div className={`flex h-16 items-center gap-2 border-b border-line ${collapsed ? "justify-center px-2" : "px-5"}`}>
          {brand.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logoUrl} alt="" className="h-9 max-w-[2.5rem] rounded object-contain" />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-solar text-white"><Sun className="h-5 w-5" aria-hidden /></span>
          )}
          <div className={`min-w-0 ${collapsed ? "hidden" : ""}`}>
            <span className="block truncate font-semibold leading-tight text-slate-900">{brand.name}</span>
            {brand.tagline && <span className="block truncate text-xs text-slate-500">{brand.tagline}</span>}
          </div>
        </div>
        <nav className="space-y-0.5 px-3 py-4" aria-label="Navigation principale">
          {items.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                title={collapsed ? label : undefined}
                className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 ${collapsed ? "justify-center" : ""} text-sm transition ${
                  active ? "bg-solar-soft font-medium text-solar-dark" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                                <Icon className="h-[18px] w-[18px]" aria-hidden />
                <span className={collapsed ? "sr-only" : ""}>{label}</span>
              </Link>
            );
          })}
        </nav>
        <button type="button" onClick={() => setCollapsed((v) => !v)} className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={collapsed ? "Déployer le menu" : "Réduire le menu"}>
          {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-line bg-white/85 px-4 backdrop-blur lg:px-8">
          <div className="flex min-w-0 items-center gap-2 lg:hidden">
            {brand.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.logoUrl} alt="" className="h-8 max-w-[2.5rem] rounded object-contain" />
            ) : (
              <Sun className="h-6 w-6 text-solar" aria-hidden />
            )}
            <span className="truncate font-semibold">{brand.name}</span>
          </div>
          <p className="hidden shrink-0 text-sm text-slate-500 xl:block">{user.organization}</p>
          <div className="flex-1" />
          <div className="flex items-center gap-1 sm:gap-3">
            <Notifications />
            <div className="text-right text-sm leading-tight">
              <p className="max-w-[7rem] truncate font-medium sm:max-w-none">{user.name || "Utilisateur"}</p>
              <p className="text-xs text-slate-500">{user.role}</p>
            </div>
            <form action={logout}>
              <button type="submit" className="rounded-lg p-2 text-slate-600 hover:bg-gray-100" aria-label="Se déconnecter">
                <LogOut className="h-5 w-5" />
              </button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 space-y-6 p-4 pb-24 lg:p-8">{children}</main>
      </div>

      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <div className={`fixed inset-x-0 bottom-0 z-40 rounded-t-2xl bg-white p-5 pb-24 shadow-2xl transition-transform duration-300 lg:hidden ${open ? "translate-y-0" : "translate-y-full"}`} role="dialog" aria-label="Applications" aria-hidden={!open}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Applications</h2>
          <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-2 hover:bg-gray-100" aria-label="Fermer"><X className="h-5 w-5" /></button>
        </div>
        <ul className="grid grid-cols-4 gap-3">
          {items.map(({ href, short, icon: Icon }) => (
            <li key={href}>
              <Link href={href} tabIndex={open ? 0 : -1} onClick={() => setOpen(false)} className="flex flex-col items-center gap-1.5 text-center active:scale-95">
                <span className={`flex h-14 w-14 items-center justify-center rounded-xl bg-solar-soft text-solar-dark`}><Icon className="h-6 w-6" aria-hidden /></span>
                <span className="text-xs font-medium text-slate-700">{short}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-50 flex border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Navigation mobile">
        {bottom.map(({ href, short, icon: Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <Link key={href} href={href} onClick={() => setOpen(false)} className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${active && !open ? "font-semibold text-solar-dark" : "text-slate-500"}`}>
              <Icon className="h-5 w-5" aria-hidden />{short}
            </Link>
          );
        })}
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${open || moreActive ? "font-semibold text-solar-dark" : "text-slate-500"}`}>
          <LayoutGrid className="h-5 w-5" aria-hidden />Plus
        </button>
      </nav>
    </div>
  );
}
