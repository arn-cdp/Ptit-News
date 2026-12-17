"use client";

import { useActionState } from "react";
import Link from "next/link";
import { User, Mail, Lock, CircleAlert } from "lucide-react";
import { inscrire, type EtatInscription } from "./actions";
import { Champ } from "@/components/ui/Champ";
import { BoutonPrincipal } from "@/components/ui/BoutonPrincipal";

const etatInitial: EtatInscription = {};

export function FormulaireInscription() {
  const [etat, action] = useActionState(inscrire, etatInitial);

  return (
    <form action={action} noValidate className="flex flex-1 flex-col gap-5">
      <Champ
        label="Ton prénom"
        name="prenom"
        icone={User}
        placeholder="Claire"
        autoComplete="given-name"
        defaultValue={etat.valeurs?.prenom}
        erreur={etat.erreurs?.prenom}
      />
      <Champ
        label="Ton adresse e-mail"
        name="email"
        type="email"
        icone={Mail}
        placeholder="prenom@exemple.fr"
        autoComplete="email"
        defaultValue={etat.valeurs?.email}
        erreur={etat.erreurs?.email}
      />
      <Champ
        label="Ton mot de passe"
        name="motDePasse"
        type="password"
        icone={Lock}
        placeholder="8 caractères minimum"
        autoComplete="new-password"
        erreur={etat.erreurs?.motDePasse}
      />

      {!etat.erreurs?.motDePasse && (
        <p className="text-[13px] text-doux">
          Astuce : une petite phrase facile à retenir fait un très bon mot de passe.
        </p>
      )}

      {etat.erreurs?.general && (
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-terracotta-clair p-3.5 text-[13px] text-encre">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-terracotta" />
          {etat.erreurs.general}
        </p>
      )}

      <div className="flex-1" />

      <BoutonPrincipal enCours="Création du compte…">Créer mon compte</BoutonPrincipal>

      <p className="text-center text-sm text-doux">
        Déjà un compte ?{" "}
        <Link href="/connexion" className="font-semibold text-terracotta">
          Se connecter
        </Link>
      </p>
    </form>
  );
}