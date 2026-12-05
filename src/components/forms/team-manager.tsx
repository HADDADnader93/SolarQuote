"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { changeMemberRole, inviteMember, resendMemberInvite, setMemberActive } from "@/server/actions/team";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";
import { ErrorBox, ghostCls } from "@/components/ui/primitives";

type Member = { id: string; full_name: string; role: Role; is_active: boolean };
const opts = Object.entries(ROLE_LABELS);

export function TeamManager({ members, selfId, allowed }: { members: Member[]; selfId: string; allowed: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("commercial");

  const run = (fn: () => Promise<{ error?: string; message?: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.error) setMsg({ ok: false, text: r.error });
      else { setMsg(r.message ? { ok: true, text: r.message } : undefined); after?.(); router.refresh(); }
    });

  return (
    <div className="space-y-4">
      {!allowed && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">La gestion d&apos;équipe est disponible avec la formule Business. Les autres formules sont limitées à un utilisateur.</p>}
      {msg && (msg.ok ? <p role="status" className="text-sm text-green-700">{msg.text}</p> : <ErrorBox>{msg.text}</ErrorBox>)}
      <ul className="divide-y divide-line rounded-xl border border-line bg-white">
        {members.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
            <span className="font-medium">{m.full_name || "—"}{m.id === selfId && " (vous)"}{!m.is_active && <span className="ml-2 text-gray-500">désactivé</span>}</span>
            <span className="flex items-center gap-2">
              <select aria-label={`Rôle de ${m.full_name}`} disabled={!allowed || pending || m.id === selfId} value={m.role}
                onChange={(e) => run(() => changeMemberRole(m.id, e.target.value))} className="rounded-lg border border-line px-2 py-1">
                {opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              {m.id !== selfId && allowed && m.is_active && (
                <button type="button" disabled={pending} className={ghostCls} onClick={() => run(() => resendMemberInvite(m.id))}>Renvoyer le lien</button>
              )}
              {m.id !== selfId && allowed && (
                <button type="button" disabled={pending} className={ghostCls} onClick={() => run(() => setMemberActive(m.id, !m.is_active))}>{m.is_active ? "Désactiver" : "Réactiver"}</button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {allowed && (
        <form className="space-y-3 rounded-xl border border-line bg-white p-5 shadow-sm"
          onSubmit={(e) => { e.preventDefault(); run(() => inviteMember({ email, full_name: name, role }), () => { setEmail(""); setName(""); }); }}>
          <h2 className="text-sm font-semibold">Inviter un membre</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input aria-label="Nom complet" placeholder="Nom complet" required value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-line px-3 py-2 text-sm" />
            <input aria-label="E-mail" placeholder="E-mail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-lg border border-line px-3 py-2 text-sm" />
            <select aria-label="Rôle" value={role} onChange={(e) => setRole(e.target.value as Role)} className="rounded-lg border border-line px-3 py-2 text-sm">
              {opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
          <button type="submit" disabled={pending} className="rounded-lg bg-solar px-4 py-2 text-sm font-semibold text-white hover:bg-solar-dark disabled:opacity-60">Envoyer l&apos;invitation</button>
        </form>
      )}
    </div>
  );
}
