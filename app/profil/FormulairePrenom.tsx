"use client";

import { useActionState } from "react";
import { User, Check } from "lucide-react";
import { modifierPrenom, type EtatPrenom } from "./actions";
import { Champ } from "@/components/ui/Champ";
import { BoutonPrincipal } from "@/components/ui/BoutonPrincipal";

export function FormulairePrenom({ prenom }: { prenom: string }) {
  const [etat, action] = useActionState(modifierPrenom, { prenom } as EtatPrenom);

  return (
    <form action={action} noValidate className="flex flex-col gap-3">
      <Champ
        label="Ton prénom"
        name="prenom"
        icone={User}
        autoComplete="given-name"
        defaultValue={etat.prenom}
        erreur={etat.erreur}
      />
      {etat.succes && (
        <p role="status" className="flex items-center gap-1.5 text-[13px] font-semibold text-encre">
          <Check aria-hidden className="size-4 text-terracotta" />
          Prénom enregistré
        </p>
      )}
      <BoutonPrincipal enCours="Enregistrement…">Enregistrer le prénom</BoutonPrincipal>
    </form>
  );
}