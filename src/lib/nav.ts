import { CalendarDays, CreditCard, FileText, FolderKanban, LayoutDashboard, LifeBuoy, Package, Inbox, Receipt, Settings, Users, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; short: string; icon: LucideIcon; tone: string; roles?: string[] };

export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Tableau de bord", short: "Accueil", icon: LayoutDashboard, tone: "bg-solar-soft text-solar-dark" },
  { href: "/customers", label: "Clients", short: "Clients", icon: Users, tone: "bg-sky-100 text-sky-700" },
  { href: "/projects", label: "Projets", short: "Projets", icon: FolderKanban, tone: "bg-violet-100 text-violet-700" },
  { href: "/quotes", label: "Devis", short: "Devis", icon: FileText, tone: "bg-amber-100 text-amber-700" },
  { href: "/leads", label: "Demandes du site", short: "Demandes", icon: Inbox, tone: "bg-cyan-100 text-cyan-700", roles: ["admin", "commercial"] },
  { href: "/invoices", label: "Factures", short: "Factures", icon: Receipt, tone: "bg-emerald-100 text-emerald-700", roles: ["admin", "commercial", "accountant"] },
  { href: "/catalog", label: "Catalogue", short: "Catalogue", icon: Package, tone: "bg-orange-100 text-orange-700" },
  { href: "/service", label: "SAV & tickets", short: "SAV", icon: LifeBuoy, tone: "bg-rose-100 text-rose-700" },
  { href: "/hr", label: "RH & congés", short: "RH", icon: CalendarDays, tone: "bg-teal-100 text-teal-700" },
  { href: "/billing", label: "Abonnement", short: "Abonnement", icon: CreditCard, tone: "bg-indigo-100 text-indigo-700", roles: ["admin", "accountant"] },
  { href: "/settings", label: "Paramètres", short: "Réglages", icon: Settings, tone: "bg-gray-200 text-gray-700", roles: ["admin"] },
];

export const navFor = (role: string) => NAV.filter((n) => !n.roles || n.roles.includes(role));
