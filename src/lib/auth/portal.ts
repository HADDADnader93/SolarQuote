import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { homePath } from "./home";

export type PortalOverview = {
  customer_id: string;
  customer_name: string;
  organization_id: string;
  organization_name: string;
  quotes_to_answer: number;
  open_tickets: number;
  projects: number;
};

// Réservé aux comptes clients ; les membres de l'équipe sont renvoyés vers leur espace.
export async function requirePortal() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const { data } = await supabase.rpc("portal_overview");
  if (!data) redirect(await homePath(supabase));
  return { supabase, user: auth.user, overview: data as PortalOverview };
}
