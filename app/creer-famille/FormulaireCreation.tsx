"use client";

import { useActionState } from "react";
import { House, ShieldCheck } from "lucide-react";
import { creerFamille, type EtatCreation } from "./actions";
import { Champ } from "@/components/ui/Champ";
import { BoutonPrincipal } from "@/components/ui/BoutonPrincipal";
import { Note } from "@/components/ui/Note";

const etatInitial: EtatCreation = {};

export function FormulaireCreation() {
  const [etat, action] = useActionState(creerFamille, etatInitial);

  return (
    <form action={action} noValidate className="flex flex-1 flex-col gap-5">
      <Champ
        label="Nom de la famille"
        name="nom"
        icone={House}
        placeholder="Famille Martin"
        autoComplete="off"
        defaultValue={etat.nom}
        erreur={etat.erreur}
      />

      <Note icone={ShieldCheck}>
        Tu deviendras gestionnaire : tu pourras inviter des proches et gérer les membres. Une seule
        création par compte.
      </Note>

      <div className="flex-1" />
      <BoutonPrincipal enCours="Création…">Créer la famille</BoutonPrincipal>
    </form>
  );
}