import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { loadBrand } from "@/server/queries/brand";
import { BrandForm } from "@/components/forms/brand-form";

export default function Page() {
  return <Suspense><Content /></Suspense>;
}

async function Content() {
  const { supabase, profile } = await requireSession();
  const { brand, logoUrl } = await loadBrand(supabase, profile.organizationId);
  return <BrandForm initial={brand} logoUrl={logoUrl} />;
}
