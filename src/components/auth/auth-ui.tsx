"use client";

import { useFormStatus } from "react-dom";
import { Sun } from "lucide-react";

export function AuthShell({ title, error, children }: { title: string; error?: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-2 text-solar-dark">
          <Sun className="h-7 w-7 text-solar" aria-hidden />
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
      className="w-full rounded-lg bg-solar px-4 py-2 text-sm font-semibold text-white hover:bg-solar-dark disabled:opacity-60"
    >
      {pending ? "Patientez…" : children}
    </button>
  );
}
