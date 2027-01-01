"use client";

import { useFormStatus } from "react-dom";
import Link from "next/link";

const inputCls =
  "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-sm transition placeholder:text-gray-400 hover:border-gray-300 focus:border-solar focus:outline-none focus:ring-2 focus:ring-solar/25";

export function FieldWrap({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-gray-700">
      {label}
      {children}
      {hint && !error && <span className="mt-1 block text-xs font-normal text-gray-500">{hint}</span>}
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

export const buttonCls = "btn-shine inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-solar to-solar-dark px-4 py-2 text-sm font-semibold text-white shadow-md shadow-solar/25 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-solar/40 active:scale-[0.98] disabled:opacity-60";
export const ghostCls = "inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium shadow-sm transition hover:-translate-y-0.5 hover:border-solar/40 hover:bg-solar-soft active:scale-[0.98] disabled:opacity-60";

export const dangerCls = "inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 hover:shadow-md active:scale-[0.98] disabled:opacity-60";
export const dangerGhostCls = "inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 shadow-sm transition hover:bg-red-50 active:scale-[0.98] disabled:opacity-60";
export const smallCls = "inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-medium shadow-sm transition hover:border-gray-300 hover:bg-gray-50 active:scale-[0.98] disabled:opacity-60";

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
