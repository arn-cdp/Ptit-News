"use client";

import { useState, useTransition } from "react";
import { Fenetre } from "@/components/ui/Fenetre";
import { lancerComposition } from "./actions";

// « Composer le numéro » (ou le recomposer) : utilise une des 5 compositions du mois (C14)
export function BoutonComposer({
  idFamille,
  mois,
  nomDuMois,
  restantes,
  recomposer = false,
}: {
  idFamille: string;
  mois: string;
  nomDuMois: string;
  restantes: number;
  recomposer?: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const titreId = `composer-${mois}`;

  function lancer() {
    demarrer(async () => {
      const r = await lancerComposition(idFamille, mois);
      if (r.ok) setOuvert(false);
      else setErreur(r.message ?? "La composition n’a pas pu démarrer.");
    });
  }

  const principal = "h-14 w-full rounded-[18px] bg-terracotta font-semibold text-white disabled:opacity-55";
  const secondaire = "h-14 w-full rounded-[18px] border-[1.5px] border-ligne bg-carte font-semibold disabled:opacity-55";

  return (
    <>
      <button type="button" onClick={() => setOuvert(true)} disabled={restantes <= 0} className={recomposer ? secondaire : principal}>
        {recomposer ? "Recomposer le numéro" : "Composer le numéro"}
      </button>

      <Fenetre ouverte={ouvert} onFermer={() => (setOuvert(false), setErreur(null))} titreId={titreId} forme="centre">
        <div className="flex flex-col gap-4">
          <h2 id={titreId} className="font-titre text-[22px] leading-tight font-semibold">
            {recomposer ? "Recomposer tout le numéro ?" : `Composer le numéro de ${nomDuMois} ?`}
          </h2>
          <p className="text-[15px] leading-relaxed text-doux">
            {recomposer
              ? "L’IA repart de zéro : les pages actuelles et tes corrections seront remplacées. "
              : "L’IA regarde les photos et te propose des thèmes. Après ton choix, elle met en page en quelques minutes. "}
            Il te restera {restantes - 1} composition{restantes - 1 > 1 ? "s" : ""} ce mois-ci.
          </p>
          {erreur && (
            <p role="alert" className="rounded-2xl bg-terracotta-clair p-3.5 text-[13px]">
              {erreur}
            </p>
          )}
          <button type="button" onClick={lancer} disabled={enCours} className={principal}>
            {enCours ? "Démarrage…" : recomposer ? "Oui, recomposer" : "Oui, composer"}
          </button>
          <button type="button" onClick={() => setOuvert(false)} className={secondaire}>
            Annuler
          </button>
        </div>
      </Fenetre>
    </>
  );
}
