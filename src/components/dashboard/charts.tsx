"use client";

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const COLORS = ["var(--brand-primary, #16a34a)", "var(--brand-dark, #14532d)", "#4ade80", "#86efac", "#65a30d", "#166534", "#bbf7d0", "#a3e635", "#15803d"];
const fmt = (v: number, currency: string) => new Intl.NumberFormat("fr-FR", { style: "currency", currency, maximumFractionDigits: 0 }).format(v);

export function RevenueChart({ data, currency = "EUR" }: { data: { month: string; revenue: number }[]; currency?: string }) {
  if (!data.length) return <EmptyChart />;
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="month" />
        <YAxis tickFormatter={(v) => `${Math.round(Number(v) / 1000)} k`} />
        <Tooltip formatter={(v) => fmt(Number(v), currency)} />
        <Bar dataKey="revenue" name="Chiffre d'affaires" fill="var(--brand-primary, #16a34a)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TypeChart({ data }: { data: { type: string; count: number }[] }) {
  if (!data.length) return <EmptyChart />;
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie data={data} dataKey="count" nameKey="type" innerRadius={55} outerRadius={90}>
          {data.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip />
      </PieChart>
    </ResponsiveContainer>
  );
}

function EmptyChart() {
  return <p className="py-16 text-center text-sm text-slate-500">Aucune donnée pour le moment.</p>;
}
