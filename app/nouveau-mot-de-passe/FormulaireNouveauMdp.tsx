"use client";

import { useActionState } from "react";
import { Lock, CircleAlert } from "lucide-react";
import { changerMotDePasse, type EtatNouveauMdp } from "./actions";
import { Champ } from "@/components/ui/Champ";
import { BoutonPrincipal } from "@/components/ui/BoutonPrincipal";

const etatInitial: EtatNouveauMdp = {};

export function FormulaireNouveauMdp() {
  const [etat, action] = useActionState(changerMotDePasse, etatInitial);

  return (
    <form action={action} noValidate className="flex flex-1 flex-col gap-5">
      <Champ
        label="Nouveau mot de passe"
        name="motDePasse"
        type="password"
        icone={Lock}
        placeholder="8 caractères minimum"
        autoComplete="new-password"
        erreur={etat.erreurs?.motDePasse}
      />
      <Champ
        label="Confirme-le"
        name="confirmation"
        type="password"
        icone={Lock}
        placeholder="Le même, une deuxième fois"
        autoComplete="new-password"
        erreur={etat.erreurs?.confirmation}
      />

      {etat.erreurs?.general && (
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-terracotta-clair p-3.5 text-[13px]">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-terracotta" />
          {etat.erreurs.general}
        </p>
      )}

      <div className="flex-1" />
      <BoutonPrincipal enCours="Enregistrement…">Enregistrer</BoutonPrincipal>
    </form>
  );
}