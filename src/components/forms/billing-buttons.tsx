"use client";

import { useState, useTransition } from "react";
import { openPortal, startCheckout } from "@/server/actions/billing";
import type { PlanCode } from "@/lib/billing/plans";
import { buttonCls, ghostCls } from "@/components/ui/primitives";

export function BillingButton({ kind, plan, children, ghost, disabled }: { kind: "checkout" | "portal"; plan?: PlanCode; children: React.ReactNode; ghost?: boolean; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  return (
    <div>
      <button type="button" disabled={pending || disabled} className={`${ghost ? ghostCls : buttonCls} disabled:opacity-60`}
        onClick={() => start(async () => { const r = kind === "portal" ? await openPortal() : await startCheckout(plan!); if (r?.error) setErr(r.error); })}>
        {pending ? "Redirection…" : children}
      </button>
      {err && <p role="alert" className="mt-2 text-sm text-red-700">{err}</p>}
    </div>
  );
}
