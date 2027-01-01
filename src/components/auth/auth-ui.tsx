"use client";

import { useFormStatus } from "react-dom";
import { Sun } from "lucide-react";

export function AuthShell({ title, error, children }: { title: string; error?: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-solar-dark via-solar-dark to-slate-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15"><Sun className="h-5 w-5" aria-hidden /></span>
          <span className="text-lg font-semibold">SolarQuote</span>
        </div>
        <div>
          <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight">Des devis photovoltaïques clairs, du premier contact à la facture.</h2>
          <p className="mt-4 max-w-md text-white/70">Clients, projets, devis, factures et SAV : tout votre métier au même endroit.</p>
        </div>
        <p className="text-sm text-white/50">© SolarQuote</p>
        <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-white/5" aria-hidden />
      </aside>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-solar text-white"><Sun className="h-5 w-5" aria-hidden /></span>
            <span className="text-lg font-semibold text-slate-900">SolarQuote</span>
          </div>
          <h1 className="mb-6 text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {error && (
            <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
          {children}
        </div>
      </div>
    </main>
  );
}

export function Field({ label, name, type = "text", autoComplete }: { label: string; name: string; type?: string; autoComplete?: string }) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <input
        name={name}
        type={type}
        autoComplete={autoComplete}
        required
        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-xs hover:border-slate-400 focus:border-solar focus:outline-none focus:ring-4 focus:ring-solar/15"
      />
    </label>
  );
}

export function SubmitButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-lg bg-solar px-4 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-solar-dark disabled:opacity-60"
    >
      {pending ? "Patientez…" : children}
    </button>
  );
}
