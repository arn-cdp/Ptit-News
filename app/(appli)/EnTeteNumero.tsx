import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SelecteurFamille } from "@/components/SelecteurFamille";
import type { FamilleMembre } from "@/lib/famille-active";
import { decaler, ecart, nomMois } from "@/lib/mois";

// En-tête du mur : famille, « Gazette n°X », mois et flèches (issue #49).
// N°1 = mois de création de la famille.
export function EnTeteNumero({
  familles,
  idActive,
  nomFamille,
  mois,
  premier,
  courant,
}: {
  familles: FamilleMembre[];
  idActive: string;
  nomFamille: string;
  mois: string;
  premier: string;
  courant: string;
}) {
  const numero = ecart(premier, mois) + 1;
  const precedent = mois !== premier ? decaler(mois, -1) : null;
  const suivant = mois !== courant ? decaler(mois, 1) : null;

  // Le mois en cours a l'adresse « / », les autres « /?mois=2026-11 »
  const lien = (m: string) => (m === courant ? "/" : `/?mois=${m}`);
  const fleche = "flex size-10 items-center justify-center rounded-full border border-ligne bg-carte";

  return (
    <header className="flex flex-col gap-1">
      <SelecteurFamille familles={familles} idActive={idActive} />
      <p className="text-[15px] font-semibold text-doux">{nomFamille}</p>
      <h1 className="font-titre text-[40px] leading-tight font-semibold">Gazette n°{numero}</h1>

      <div className="mt-1 flex items-center justify-between gap-3">
        {precedent ? (
          <Link href={lien(precedent)} aria-label={`Mois précédent : ${nomMois(precedent)}`} className={fleche}>
            <ChevronLeft aria-hidden className="size-5" />
          </Link>
        ) : (
          <span aria-hidden className="size-10" />
        )}

        <p className="text-[17px] font-semibold first-letter:uppercase">{nomMois(mois)}</p>

        {suivant ? (
          <Link href={lien(suivant)} aria-label={`Mois suivant : ${nomMois(suivant)}`} className={fleche}>
            <ChevronRight aria-hidden className="size-5" />
          </Link>
        ) : (
          <span aria-hidden className="size-10" />
        )}
      </div>
    </header>
  );
}
