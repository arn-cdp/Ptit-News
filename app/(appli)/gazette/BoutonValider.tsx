"use client";

import { useState, useTransition } from "react";
import { Fenetre } from "@/components/ui/Fenetre";
import { validerNumero } from "./actions";

// « Valider le numéro » : il ne change plus, et toute la famille peut le lire
export function BoutonValider({ idGazette, nomDuMois }: { idGazette: string; nomDuMois: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  function valider() {
    demarrer(async () => {
      const r = await validerNumero(idGazette);
      if (r.ok) setOuvert(false);
      else setErreur(r.message ?? "La validation n’a pas marché.");
    });
  }

  return (
    <>
      <button type="button" onClick={() => setOuvert(true)} className="h-14 w-full rounded-[18px] bg-terracotta font-semibold text-white">
        Valider le numéro
      </button>
      <Fenetre ouverte={ouvert} onFermer={() => (setOuvert(false), setErreur(null))} titreId="valider-numero" forme="centre">
        <div className="flex flex-col gap-4">
          <h2 id="valider-numero" className="font-titre text-[22px] leading-tight font-semibold">
            Valider le numéro de {nomDuMois} ?
          </h2>
          <p className="text-[15px] leading-relaxed text-doux">
            Il ne pourra plus être modifié. Le PDF à lire et celui pour l’imprimeur sont fabriqués, et toute la
            famille pourra lire le numéro. Cela prend environ une minute.
          </p>
          {erreur && (
            <p role="alert" className="rounded-2xl bg-terracotta-clair p-3.5 text-[13px]">
              {erreur}
            </p>
          )}
          <button type="button" onClick={valider} disabled={enCours} className="h-14 w-full rounded-[18px] bg-terracotta font-semibold text-white disabled:opacity-55">
            {enCours ? "Fabrication des PDF…" : "Oui, valider"}
          </button>
          <button type="button" onClick={() => setOuvert(false)} className="h-14 w-full rounded-[18px] border-[1.5px] border-ligne bg-carte font-semibold">
            Pas encore
          </button>
        </div>
      </Fenetre>
    </>
  );
}
