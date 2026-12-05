import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type PortalQuote = {
  id: string; reference: string; status: string; valid_until: string | null; currency: string;
  total_ht: number; total_ttc: number; created_at: string; project_name: string | null; customer_response_at: string | null;
};

export type PortalQuoteDetail = {
  id: string; reference: string; status: string; valid_until: string | null; currency: string; created_at: string;
  version: number; notes: string | null; project_name: string | null;
  customer_response_at: string | null; customer_response_comment: string | null;
  total_ht: number; total_vat: number; total_ttc: number; total_discount: number | null;
  vat_by_rate: { rate: number; base: number; vat: number }[];
  items: { label: string; quantity: number; unit: string; unit_sale_ht: number; discount_rate: number; vat_rate: number; line_total_ht: number }[];
};

export type PortalProject = { id: string; name: string; site_address: string | null; project_date: string | null; installation_type: string; status: string; total_kwc: string | null };

export type PortalTicket = { id: string; ticket_number: number; title: string; kind: string; status: string; created_at: string; updated_at: string; project_name: string | null };

export type PortalTicketDetail = {
  id: string; ticket_number: number; title: string; description: string | null; kind: string; status: string;
  created_at: string; resolved_at: string | null; project_name: string | null;
  comments: { id: string; body: string; created_at: string; from_customer: boolean }[];
  interventions: { id: string; scheduled_at: string; status: string }[];
};

export async function portalQuotes(s: SupabaseClient) {
  const { data } = await s.rpc("portal_quotes");
  return (data ?? []) as PortalQuote[];
}
export async function portalQuote(s: SupabaseClient, id: string) {
  const { data } = await s.rpc("portal_quote", { p_quote: id });
  return (data ?? null) as PortalQuoteDetail | null;
}
export async function portalProjects(s: SupabaseClient) {
  const { data } = await s.rpc("portal_projects");
  return (data ?? []) as PortalProject[];
}
export async function portalTickets(s: SupabaseClient) {
  const { data } = await s.rpc("portal_tickets");
  return (data ?? []) as PortalTicket[];
}
export async function portalTicket(s: SupabaseClient, id: string) {
  const { data } = await s.rpc("portal_ticket", { p_ticket: id });
  return (data ?? null) as PortalTicketDetail | null;
}
