"use server";

import { requireSession } from "@/lib/auth/session";

export type SearchHit = { kind: "Client" | "Projet" | "Devis"; label: string; sub: string; href: string };
export type Notice = { id: string; text: string; href: string; tone: "warn" | "info" | "ok" | "bad" };

const clean = (q: string) => q.trim().slice(0, 60).replace(/[%,()*_\\]/g, " ").trim();

export async function globalSearch(raw: string): Promise<SearchHit[]> {
  const q = clean(raw);
  if (q.length < 2) return [];
  const { supabase } = await requireSession();
  const like = `%${q}%`;
  const [customers, projects, quotes] = await Promise.all([
    supabase.from("customers").select("id, name, city").or(`name.ilike.${like},email.ilike.${like},city.ilike.${like}`).limit(5),
    supabase.from("projects").select("id, name, site_address").or(`name.ilike.${like},site_address.ilike.${like}`).limit(5),
    supabase.from("quotes").select("id, reference, status").ilike("reference", like).limit(5),
  ]);
  return [
    ...(customers.data ?? []).map((c) => ({ kind: "Client" as const, label: c.name, sub: c.city ?? "", href: `/customers/${c.id}` })),
    ...(projects.data ?? []).map((p) => ({ kind: "Projet" as const, label: p.name, sub: p.site_address ?? "", href: `/projects/${p.id}` })),
    ...(quotes.data ?? []).map((d) => ({ kind: "Devis" as const, label: d.reference, sub: "", href: `/quotes/${d.id}` })),
  ];
}

export async function getNotices(): Promise<Notice[]> {
  const { supabase, profile } = await requireSession();
  const today = new Date();
  const in7 = new Date(today.getTime() + 7 * 86400000).toISOString().slice(0, 10);
  const day = today.toISOString().slice(0, 10);
  const ago = new Date(today.getTime() - 14 * 86400000).toISOString();
  const [soon, expired, viewed, accepted, pendingLeave, me] = await Promise.all([
    supabase.from("quotes").select("id, reference, valid_until").in("status", ["pending", "sent", "viewed"]).gte("valid_until", day).lte("valid_until", in7).limit(5),
    supabase.from("quotes").select("id, reference").eq("status", "expired").order("updated_at", { ascending: false }).limit(3),
    supabase.from("quotes").select("id, reference").eq("status", "viewed").order("updated_at", { ascending: false }).limit(3),
    supabase.from("quotes").select("id, reference").eq("status", "accepted").gte("updated_at", ago).limit(3),
    supabase.from("leave_requests").select("id, employee_id").eq("status", "pending").limit(20),
    supabase.rpc("my_employee_id", { org: profile.organizationId }),
  ]);
  const toReview = (pendingLeave.data ?? []).filter((r) => profile.role === "admin" || r.employee_id !== me.data);
  return [
    ...(toReview.length ? [{ id: "leave", text: `${toReview.length} demande${toReview.length > 1 ? "s" : ""} de congé à valider`, href: "/hr/leave", tone: "warn" as const }] : []),
    ...(soon.data ?? []).map((q) => ({ id: `s${q.id}`, text: `${q.reference} expire le ${new Date(q.valid_until as string).toLocaleDateString("fr-FR")}`, href: `/quotes/${q.id}`, tone: "warn" as const })),
    ...(viewed.data ?? []).map((q) => ({ id: `v${q.id}`, text: `${q.reference} consulté par le client`, href: `/quotes/${q.id}`, tone: "info" as const })),
    ...(accepted.data ?? []).map((q) => ({ id: `a${q.id}`, text: `${q.reference} accepté`, href: `/quotes/${q.id}`, tone: "ok" as const })),
    ...(expired.data ?? []).map((q) => ({ id: `e${q.id}`, text: `${q.reference} expiré`, href: `/quotes/${q.id}`, tone: "bad" as const })),
  ];
}
