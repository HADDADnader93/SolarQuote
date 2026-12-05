import Link from "next/link";
import { Plus } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { CONTRACTS, type Contract } from "@/lib/hr/leave";
import { Empty, Loading, Table } from "@/components/ui/layout-bits";
import { LinkButton } from "@/components/ui/primitives";
import { BarList, ChartRow, count, Donut, StatGrid } from "@/components/ui/stats";

export default function Page() {
  return <Loading><Content /></Loading>;
}

async function Content() {
  const { supabase, profile } = await requireSession();
  const { data, error } = await supabase.from("employees").select("id, full_name, job_title, department, contract_type, email, is_active").order("is_active", { ascending: false }).order("full_name");
  const active = (data ?? []).filter((e) => e.is_active).length;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-600">{active} salarié{active > 1 ? "s" : ""} actif{active > 1 ? "s" : ""}</p>
        {profile.role === "admin" && <LinkButton href="/hr/new"><Plus className="h-4 w-4" /> Nouveau salarié</LinkButton>}
      </div>
      {!!data?.length && (
        <>
          <StatGrid items={[
            { label: "Salariés actifs", value: active, tone: "green" },
            { label: "Inactifs", value: data.length - active, tone: "gray" },
            { label: "Services", value: new Set(data.filter((e) => e.is_active && e.department).map((e) => e.department)).size, tone: "blue" },
          ]} />
          <ChartRow>
            <Donut title="Types de contrat" centerLabel="actifs" data={count(data.filter((e) => e.is_active), (e) => e.contract_type, CONTRACTS)} />
            <BarList title="Effectif par service" data={count(data.filter((e) => e.is_active), (e) => e.department?.trim())} />
          </ChartRow>
        </>
      )}
      {error ? <p role="alert" className="text-sm text-red-700">Chargement impossible.</p> : !data?.length ? <Empty>Aucun salarié.</Empty> : (
        <Table head={["Nom", "Poste", "Service", "Contrat", "Email", "Statut"]}>
          {data.map((e) => (
            <tr key={e.id}>
              <td className="px-4 py-3 font-medium"><Link href={`/hr/${e.id}`} className="text-solar-dark hover:underline">{e.full_name}</Link></td>
              <td className="px-4 py-3">{e.job_title ?? "—"}</td>
              <td className="px-4 py-3">{e.department ?? "—"}</td>
              <td className="px-4 py-3">{CONTRACTS[e.contract_type as Contract]}</td>
              <td className="px-4 py-3">{e.email ?? "—"}</td>
              <td className="px-4 py-3">{e.is_active ? "Actif" : "Inactif"}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
