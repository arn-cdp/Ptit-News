"use client";

import { useActionState } from "react";
import Link from "next/link";
import { KeyRound, Mail, Check } from "lucide-react";
import { demanderLien, type EtatOubli } from "./actions";
import { Champ } from "@/components/ui/Champ";
import { BoutonPrincipal } from "@/components/ui/BoutonPrincipal";
import { Pictogramme } from "@/components/ui/Pictogramme";
import { TitreEcran } from "@/components/ui/TitreEcran";

const etatInitial: EtatOubli = {};

export function FormulaireOubli() {
  const [etat, action] = useActionState(demanderLien, etatInitial);

  // Écran 12 de la maquette : « C'est envoyé ! »
  if (etat.envoye) {
    return (
      <div role="status" className="flex flex-1 flex-col gap-5">
        <Pictogramme icone={Check} ton="sauge" />
        <TitreEcran
          titre="C'est envoyé !"
          sousTitre={
            <>
              Si un compte existe avec <strong className="font-semibold text-encre">{etat.email}</strong>, tu
              vas recevoir un lien. Il reste valable 1 heure.
            </>
          }
        />
        <p className="flex items-center gap-2.5 rounded-2xl bg-carte p-3.5 text-[13px] text-doux">
          <Mail aria-hidden className="size-[18px] shrink-0" />
          Pense à regarder dans les courriers indésirables.
        </p>
        <div className="flex-1" />
        <Link
          href="/connexion"
          className="flex h-14 items-center justify-center rounded-[18px] border-[1.5px] border-ligne bg-carte font-semibold"
        >
          Retour à la connexion
        </Link>
      </div>
    );
  }

  // Écran 11 de la maquette : le formulaire
  return (
    <form action={action} noValidate className="flex flex-1 flex-col gap-5">
      <Pictogramme icone={KeyRound} />
      <TitreEcran
        titre="Mot de passe oublié ?"
        sousTitre="Indique ton adresse e-mail : on t'envoie un lien pour en choisir un nouveau."
      />
      <Champ
        label="Ton adresse e-mail"
        name="email"
        type="email"
        icone={Mail}
        placeholder="prenom@exemple.fr"
        autoComplete="email"
        defaultValue={etat.email}
        erreur={etat.erreur}
      />
      <div className="flex-1" />
      <BoutonPrincipal enCours="Envoi…">Recevoir le lien</BoutonPrincipal>
    </form>
  );
}