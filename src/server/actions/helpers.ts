import type { ZodError } from "zod";
import { canWrite, requireSession } from "@/lib/auth/session";

export type FormState = { error?: string; fieldErrors?: Record<string, string>; message?: string; values?: Record<string, string> };

export function zodState(err: ZodError, fd?: FormData): FormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".");
    if (!(key in fieldErrors)) fieldErrors[key] = issue.message;
  }
  // On renvoie les valeurs saisies : React vide le formulaire après chaque action.
  return { error: "Certains champs sont invalides.", fieldErrors, values: fd ? formValues(fd) : undefined };
}

export function formValues(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") out[k] = v;
  return out;
}

export async function writerSession() {
  const session = await requireSession();
  if (!canWrite(session.profile.role)) return null;
  return session;
}

export const FORBIDDEN: FormState = { error: "Vous n'avez pas les droits pour cette action." };

export function dbError(code: string | undefined, fkMessage: string): string {
  return code === "23503" ? fkMessage : "Opération impossible, réessayez.";
}
