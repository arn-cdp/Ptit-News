import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BoutonRetour } from "@/components/ui/BoutonRetour";
import { lireFamilleActive } from "@/lib/famille-active";
import { moisCourant, nomMois } from "@/lib/mois";
import { FormulairePublier } from "./FormulairePublier";

export const metadata = { title: "Publier – P'tit News" };

export default function PublierPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pt-4 pb-[calc(24px+env(safe-area-inset-bottom))]">
      <BoutonRetour href="/" label="Retour au mur" />
      <Suspense fallback={<Squelette />}>
        <ContenuPublier />
      </Suspense>
    </main>
  );
}

async function ContenuPublier() {
  const { familles, active } = await lireFamilleActive();
  if (!active) redirect("/bienvenue");

  // Le post part dans le numéro du mois en cours (rempli par la base)
  const mois = nomMois(moisCourant(), false);

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="font-titre text-[34px] leading-tight font-semibold">Publier un souvenir</h1>
        <p className="leading-relaxed text-doux">
          Pour la gazette de {mois}
          {familles.length > 1 && (
            <>
              {" "}
              de <strong className="font-semibold text-encre">{active.nom}</strong>
            </>
          )}
          .
        </p>
      </div>
      <FormulairePublier idFamille={active.id} />
    </>
  );
}

function Squelette() {
  return (
    <div aria-busy="true" aria-label="Chargement" className="flex flex-col gap-5">
      <div className="h-10 w-2/3 animate-pulse rounded-xl bg-carte" />
      <div className="aspect-[4/5] animate-pulse rounded-3xl bg-carte" />
    </div>
  );
}
