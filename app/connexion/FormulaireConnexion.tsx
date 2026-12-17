"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Mail, Lock, CircleAlert } from "lucide-react";
import { seConnecter, type EtatConnexion } from "./actions";
import { Champ } from "@/components/ui/Champ";
import { BoutonPrincipal } from "@/components/ui/BoutonPrincipal";

const etatInitial: EtatConnexion = {};

export function FormulaireConnexion() {
  const [etat, action] = useActionState(seConnecter, etatInitial);

  return (
    <form action={action} noValidate className="flex flex-1 flex-col gap-4">
      <div className="flex-1" />

      {etat.nonConfirme && (
        <div role="alert" className="flex items-start gap-2.5 rounded-2xl bg-terracotta-clair p-3.5 text-[13px]">
          <CircleAlert aria-hidden className="mt-0.5 size-[18px] shrink-0 text-terracotta" />
          <div className="flex flex-col gap-1">
            <p>Confirme d’abord ton adresse e-mail avec le lien reçu.</p>
            <Link href="/verifie-tes-emails" className="font-semibold text-terracotta">
              Renvoyer l’e-mail
            </Link>
          </div>
        </div>
      )}

      <Champ
        label="Ton adresse e-mail"
        name="email"
        type="email"
        icone={Mail}
        placeholder="prenom@exemple.fr"
        autoComplete="email"
        defaultValue={etat.email}
        erreur={etat.erreurs?.email}
      />
      <Champ
        label="Ton mot de passe"
        name="motDePasse"
        type="password"
        icone={Lock}
        placeholder="Ton mot de passe"
        autoComplete="current-password"
        erreur={etat.erreurs?.motDePasse}
      />

      <Link href="/mot-de-passe-oublie" className="self-end text-sm font-semibold text-terracotta">
        Mot de passe oublié ?
      </Link>

      {etat.erreurs?.general && (
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-terracotta-clair p-3.5 text-[13px]">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-terracotta" />
          {etat.erreurs.general}
        </p>
      )}

      <BoutonPrincipal enCours="Connexion…">Se connecter</BoutonPrincipal>

      <p className="text-center text-sm text-doux">
        Pas encore de compte ?{" "}
        <Link href="/inscription" className="font-semibold text-terracotta">
          Créer un compte
        </Link>
      </p>
    </form>
  );
}