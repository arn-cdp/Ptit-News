import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { moisCourant, nomMois, premierJour } from "@/lib/mois";
import { estCompositeur } from "@/lib/gazette/etapes";
import { BoutonRetour } from "@/components/ui/BoutonRetour";

// Toutes les familles, pour l'administrateur de P’tit News : ouvrir la gazette de chacune.
// La base ne montre toutes les familles qu'à un compte de private.administrateurs.
export default function FamillesPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 pt-6 pb-6">
      <Suspense fallback={<div aria-hidden className="h-[300px] animate-pulse rounded-[24px] bg-ligne/60" />}>
        <Familles />
      </Suspense>
    </main>
  );
}

const STATUTS: Record<string, string> = {
  en_cours: "Composition en cours",
  erreur: "Composition en erreur",
  a_relire: "À relire",
  valide: "Validé",
};

async function Familles() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!estCompositeur(auth?.claims?.sub)) redirect("/gazette");

  const mois = moisCourant();
  const [{ data: familles }, { data: posts }, { data: gazettes }] = await Promise.all([
    supabase.from("families").select("id, name, created_at").order("name"),
    supabase.from("posts").select("family_id").eq("issue_month", premierJour(mois)),
    supabase.from("gazettes").select("family_id, statut").eq("issue_month", premierJour(mois)),
  ]);
  const photos = new Map<string, number>();
  for (const p of posts ?? []) photos.set(p.family_id, (photos.get(p.family_id) ?? 0) + 1);
  const statuts = new Map((gazettes ?? []).map((g) => [g.family_id, g.statut]));

  return (
    <>
      <header className="flex items-center gap-3">
        <BoutonRetour href="/gazette" label="Retour à la gazette" />
        <div className="flex flex-col">
          <h1 className="font-titre text-[28px] leading-tight font-semibold">Toutes les familles</h1>
          <p className="text-[13px] text-doux first-letter:uppercase">Numéro de {nomMois(mois, false)}</p>
        </div>
      </header>

      {!familles?.length ? (
        <p className="text-[15px] text-doux">
          Aucune famille. Si tu en attendais, vérifie que ton compte est bien dans la liste des administrateurs.
        </p>
      ) : (
        <ul className="rounded-[20px] bg-carte px-4 py-1">
          {familles.map((f) => {
            const n = photos.get(f.id) ?? 0;
            const statut = statuts.get(f.id);
            return (
              <li key={f.id} className="border-b border-ligne last:border-b-0">
                <Link href={`/gazette?famille=${f.id}`} className="flex items-center justify-between gap-3 py-3.5">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold">{f.name}</span>
                    <span className="text-[13px] text-doux">
                      {n} photo{n > 1 ? "s" : ""} ce mois-ci · {statut ? STATUTS[statut] ?? statut : "pas encore composé"}
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-doux" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
