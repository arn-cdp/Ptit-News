import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SelecteurFamille } from "@/components/SelecteurFamille";
import type { FamilleMembre } from "@/lib/famille-active";
import { decaler, ecart, nomMois } from "@/lib/mois";

// En-tête du mur (maquette Figma) : sélecteur de famille, « Décembre n°3 »,
// flèches vers les mois voisins (issue #49). N°1 = mois de création de la famille.
export function EnTeteNumero({
  familles,
  idActive,
  nomFamille,
  mois,
  premier,
  courant,
  chemin = "/",
  famille,
}: {
  familles: FamilleMembre[];
  idActive: string;
  nomFamille: string;
  mois: string;
  premier: string;
  courant: string;
  chemin?: string; // « / » pour le mur, « /gazette » pour la gazette
  famille?: string; // l'administrateur regarde une autre famille : gardée dans les liens
}) {
  const numero = ecart(premier, mois) + 1;
  const precedent = mois !== premier ? decaler(mois, -1) : null;
  const suivant = mois !== courant ? decaler(mois, 1) : null;
  // L'année n'apparaît que pour un mois d'une autre année
  const titre = nomMois(mois, mois.slice(0, 4) !== courant.slice(0, 4));

  // Le mois en cours a l'adresse « / », les autres « /?mois=2026-11 » (idem sous /gazette)
  const lien = (m: string) => {
    const q = new URLSearchParams();
    if (famille) q.set("famille", famille);
    if (m !== courant) q.set("mois", m);
    return q.size ? `${chemin}?${q}` : chemin;
  };
  const fleche = "flex size-10 items-center justify-center rounded-full border border-ligne bg-carte";

  return (
    <header className="flex items-end justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <SelecteurFamille familles={familles} idActive={idActive} libelle={nomFamille} />
        <h1 className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="font-titre text-[clamp(32px,9.6vw,40px)] leading-[1.05] font-semibold tracking-[-0.02em] whitespace-nowrap first-letter:uppercase">
            {titre}
          </span>
          <span className="font-titre text-2xl font-semibold text-terracotta italic">n°{numero}</span>
        </h1>
      </div>

      <nav aria-label="Numéros de la gazette" className="flex shrink-0 gap-1.5">
        {precedent ? (
          <Link href={lien(precedent)} aria-label={`Mois précédent : ${nomMois(precedent)}`} className={fleche}>
            <ChevronLeft aria-hidden className="size-5" strokeWidth={1.7} />
          </Link>
        ) : (
          <span aria-hidden className={`${fleche} opacity-40`}>
            <ChevronLeft className="size-5" strokeWidth={1.7} />
          </span>
        )}
        {suivant ? (
          <Link href={lien(suivant)} aria-label={`Mois suivant : ${nomMois(suivant)}`} className={fleche}>
            <ChevronRight aria-hidden className="size-5" strokeWidth={1.7} />
          </Link>
        ) : (
          <span aria-hidden className={`${fleche} opacity-40`}>
            <ChevronRight className="size-5" strokeWidth={1.7} />
          </span>
        )}
      </nav>
    </header>
  );
}
