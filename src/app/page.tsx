import { redirect } from "next/navigation";
import { Suspense } from "react";
import { homePath } from "@/lib/auth/home";
import { createClient } from "@/lib/supabase/server";

async function Redirector() {
  redirect(await homePath(await createClient()));
  return null;
}

export default function Home() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Chargement…</p>}>
      <Redirector />
    </Suspense>
  );
}
