import "server-only";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function mailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

// EMAIL_FROM peut être une adresse seule ou « Nom <adresse> » : on n'en garde que l'adresse.
function fromAddress() {
  const raw = process.env.EMAIL_FROM ?? "";
  return raw.match(/<([^<>]+)>/)?.[1] ?? raw.replace(/^["']|["']$/g, "").trim();
}

type Mail = {
  to: string;
  subject: string;
  html: string;
  fromName: string;
  replyTo?: string | null;
  attachments?: { filename: string; content: Buffer }[];
};

export async function sendMail(m: Mail): Promise<{ error?: string }> {
  if (!mailConfigured()) return { error: "L'envoi d'e-mails n'est pas configuré (RESEND_API_KEY / EMAIL_FROM)." };
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: `${m.fromName.replace(/[<>"]/g, "")} <${fromAddress()}>`,
    to: m.to,
    replyTo: m.replyTo || undefined,
    subject: m.subject,
    html: m.html,
    attachments: m.attachments?.map((a) => ({ filename: a.filename, content: a.content.toString("base64"), contentType: "application/pdf" })),
  });
  return error ? { error: "L'e-mail n'a pas pu être envoyé." } : {};
}

export function portalQuoteUrl(quoteId: string) {
  return `${process.env.NEXT_PUBLIC_SITE_URL}/portal/quotes/${quoteId}`;
}

export function button(url: string, label: string) {
  return `<p><a href="${esc(url)}" style="display:inline-block;background:#f59e0b;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">${esc(label)}</a></p>`;
}

// Prévient l'équipe (e-mail de l'entreprise) d'une réponse ou d'un message du client ; sans effet si l'e-mail n'est pas configuré.
export async function notifyTeam(quoteId: string, subject: string, text: string) {
  if (!mailConfigured()) return;
  try {
    const admin = createAdminClient();
    const { data: q } = await admin.from("quotes").select("reference, organization_id").eq("id", quoteId).maybeSingle();
    if (!q) return;
    const { data: org } = await admin.from("organizations").select("name, email").eq("id", q.organization_id).maybeSingle();
    if (!org?.email) return;
    const url = `${process.env.NEXT_PUBLIC_SITE_URL}/quotes/${quoteId}`;
    await sendMail({
      to: org.email,
      fromName: "SolarQuote",
      subject: `${subject} — devis ${q.reference}`,
      html: `<p>${esc(text).replace(/\n/g, "<br>")}</p>${button(url, "Ouvrir le devis")}`,
    });
  } catch (e) {
    console.error("notifyTeam", e);
  }
}
