import Link from "next/link";
import { Plus } from "lucide-react";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { Empty, PageHeader, Table } from "@/components/ui/layout-bits";
import { LinkButton } from "@/components/ui/primitives";

export default function SuppliersPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { supabase, profile } = await requireSession();
  const { data } = await supabase.from("suppliers").select("id, name, email, phone").order("name");
  return (
    <div className="space-y-4">
      <PageHeader
        title="Fournisseurs"
        actions={
          <>
            <LinkButton href="/catalog" ghost>Catalogue</LinkButton>
            {canWrite(profile.role) && (
              <LinkButton href="/catalog/suppliers/new">
                <Plus className="h-4 w-4" /> Nouveau fournisseur
              </LinkButton>
            )}
          </>
        }
      />
      {!data?.length ? (
        <Empty>Aucun fournisseur.</Empty>
      ) : (
        <Table head={["Nom", "Email", "Téléphone"]}>
          {data.map((s) => (
            <tr key={s.id}>
              <td className="px-4 py-3 font-medium"><Link className="text-solar-dark hover:underline" href={`/catalog/suppliers/${s.id}`}>{s.name}</Link></td>
              <td className="px-4 py-3">{s.email ?? "—"}</td>
              <td className="px-4 py-3">{s.phone ?? "—"}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
