"use client";

import { useActionState } from "react";
import { Info } from "lucide-react";
import { rejoindreFamille, type EtatRejoindre } from "./actions";
import { ChampCode } from "./ChampCode";
import { BoutonPrincipal } from "@/components/ui/BoutonPrincipal";
import { Note } from "@/components/ui/Note";

const etatInitial: EtatRejoindre = {};

export function FormulaireRejoindre({ codeInitial = "" }: { codeInitial?: string }) {
  const [etat, action] = useActionState(rejoindreFamille, etatInitial);

  return (
    <form action={action} noValidate className="flex flex-1 flex-col gap-5">
      <ChampCode
        // La clé change à chaque réponse : le champ repart de la valeur renvoyée
        key={etat.code ?? codeInitial}
        valeurInitiale={etat.code ?? codeInitial}
        erreur={etat.complet ? undefined : etat.erreur}
      />

      {etat.complet && (
        <Note icone={Info} ton="alerte">
          Tu fais déjà partie de 2 familles, le maximum. Pour rejoindre celle-ci, quitte d’abord l’une
          d’elles depuis sa page Famille.
        </Note>
      )}

      <div className="flex-1" />
      <BoutonPrincipal enCours="Vérification…" desactive={etat.bloque || etat.complet}>
        Rejoindre la famille
      </BoutonPrincipal>
    </form>
  );
}