"use client";

import { useFormStatus } from "react-dom";
import Link from "next/link";

const inputCls =
  "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 hover:border-slate-400 focus:border-solar focus:outline-none focus:ring-4 focus:ring-solar/15";

export function FieldWrap({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      {children}
      {hint && !error && <span className="mt-1 block text-xs font-normal text-slate-500">{hint}</span>}
      {error && <span role="alert" className="mt-1 block text-xs font-normal text-red-600">{error}</span>}
    </label>
  );
}

type FieldProps = { label: string; error?: string; hint?: string };

export function Input({ label, error, hint, ...rest }: FieldProps & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <FieldWrap label={label} error={error} hint={hint}>
      <input {...rest} className={inputCls} aria-invalid={!!error} />
    </FieldWrap>
  );
}

export function Textarea({ label, error, hint, ...rest }: FieldProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <FieldWrap label={label} error={error} hint={hint}>
      <textarea rows={3} {...rest} className={inputCls} aria-invalid={!!error} />
    </FieldWrap>
  );
}

export function Select({
  label,
  error,
  hint,
  options,
  placeholder,
  ...rest
}: FieldProps & { options: { value: string; label: string }[]; placeholder?: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <FieldWrap label={label} error={error} hint={hint}>
      <select {...rest} className={inputCls} aria-invalid={!!error}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldWrap>
  );
}

export function SubmitButton({ children, danger }: { children: React.ReactNode; danger?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={danger ? dangerCls : buttonCls}
    >
      {pending ? "Patientez…" : children}
    </button>
  );
}

export const buttonCls = "inline-flex items-center justify-center gap-2 rounded-lg bg-solar px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-solar-dark active:scale-[0.98] disabled:opacity-60";
export const ghostCls = "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 active:scale-[0.98] disabled:opacity-60";

export const dangerCls = "inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-red-700 active:scale-[0.98] disabled:opacity-60";
export const dangerGhostCls = "inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 shadow-xs transition hover:bg-red-50 active:scale-[0.98] disabled:opacity-60";
export const smallCls = "inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 active:scale-[0.98] disabled:opacity-60";

export function LinkButton({ href, children, ghost }: { href: string; children: React.ReactNode; ghost?: boolean }) {
  return (
    <Link href={href} className={ghost ? ghostCls : buttonCls}>
      {children}
    </Link>
  );
}

export function ErrorBox({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
      {children}
    </p>
  );
}

export function DeleteForm({ action, label = "Supprimer", confirm }: { action: () => Promise<{ error?: string } | void>; label?: string; confirm: string }) {
  return (
    <form
      action={async () => {
        if (!window.confirm(confirm)) return;
        const res = await action();
        if (res?.error) window.alert(res.error);
      }}
    >
      <SubmitButton danger>{label}</SubmitButton>
    </form>
  );
}
