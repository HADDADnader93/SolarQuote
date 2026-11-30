import type { ZodError } from "zod";
import { canWrite, requireSession } from "@/lib/auth/session";

export type FormState = { error?: string; fieldErrors?: Record<string, string>; message?: string };

export function zodState(err: ZodError): FormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".");
    if (!(key in fieldErrors)) fieldErrors[key] = issue.message;
  }
  return { error: "Certains champs sont invalides.", fieldErrors };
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
