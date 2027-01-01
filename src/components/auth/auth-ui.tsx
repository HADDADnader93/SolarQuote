"use client";

import { useFormStatus } from "react-dom";
import { Sun } from "lucide-react";

export function AuthShell({ title, error, children }: { title: string; error?: string; children: React.ReactNode }) {
  return (
    <main className="gradient-pan relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-solar-dark via-solar to-sky-600 p-4">
      <div className="blob pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-amber-300/30 blur-3xl" aria-hidden />
      <div className="blob pointer-events-none absolute -bottom-32 -right-24 h-[28rem] w-[28rem] rounded-full bg-sky-300/30 blur-3xl" style={{ animationDelay: "-6s" }} aria-hidden />
      <div className="fade-up relative w-full max-w-md rounded-2xl border border-white/40 bg-white/90 p-8 shadow-2xl backdrop-blur-xl">
        <div className="mb-6 flex items-center gap-2 text-solar-dark">
          <Sun className="h-7 w-7 animate-[spin_20s_linear_infinite] text-amber-500" aria-hidden />
          <span className="text-xl font-semibold">SolarQuote</span>
        </div>
        <h1 className="mb-4 text-lg font-semibold">{title}</h1>
        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        {children}
      </div>
    </main>
  );
}

export function Field({ label, name, type = "text", autoComplete }: { label: string; name: string; type?: string; autoComplete?: string }) {
  return (
    <label className="block text-sm font-medium text-gray-700">
      {label}
      <input
        name={name}
        type={type}
        autoComplete={autoComplete}
        required
        className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm focus:border-solar focus:outline-none focus:ring-2 focus:ring-solar/30"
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
      className="btn-shine w-full rounded-lg bg-gradient-to-r from-solar to-solar-dark px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-solar/30 transition hover:-translate-y-0.5 hover:shadow-lg disabled:opacity-60"
    >
      {pending ? "Patientez…" : children}
    </button>
  );
}
