"use client";

import { useState, useTransition } from "react";
import { LogOut } from "lucide-react";
import { Fenetre } from "@/components/ui/Fenetre";
import { quitterFamille } from "./actions";

type BoutonQuitterProps = {
  idFamille: string;
  nomFamille: string;
  bloque: string | null; // raison qui empêche de quitter, ou null
};

export function BoutonQuitter({ idFamille, nomFamille, bloque }: BoutonQuitterProps) {
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  function quitter() {
    demarrer(async () => {
      // En cas de succès, l'action redirige : on ne revient ici qu'en cas d'erreur
      const resultat = await quitterFamille(idFamille);
      if (!resultat.ok) setErreur(resultat.message ?? "Ça n'a pas marché.");
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setOuvert(true)}
        disabled={!!bloque}
        className="flex h-14 w-full items-center justify-center gap-2 rounded-[18px] border-[1.5px] border-ligne bg-carte font-semibold text-terracotta disabled:opacity-45"
      >
        <LogOut aria-hidden className="size-5" />
        Quitter la famille
      </button>
      {bloque && <p className="text-center text-xs text-doux">{bloque}</p>}

      <Fenetre ouverte={ouvert} onFermer={() => setOuvert(false)} titreId="titre-quitter" forme="centre">
        <div className="flex flex-col gap-3">
          <h2 id="titre-quitter" className="font-titre text-[26px] leading-tight font-semibold">
            Quitter {nomFamille}&nbsp;?
          </h2>
          <p className="leading-relaxed text-doux">
            Tu ne verras plus les souvenirs de cette famille. Pour revenir, il te faudra un nouveau code
            d’invitation.
          </p>
          {erreur && (
            <p role="alert" className="text-[13px] font-semibold text-terracotta">
              {erreur}
            </p>
          )}
          <button
            type="button"
            onClick={quitter}
            disabled={enCours}
            className="mt-2 h-14 w-full rounded-[18px] bg-terracotta font-semibold text-white disabled:opacity-55"
          >
            {enCours ? "Départ…" : "Quitter la famille"}
          </button>
          <button
            type="button"
            onClick={() => setOuvert(false)}
            className="h-14 w-full rounded-[18px] border-[1.5px] border-ligne bg-carte font-semibold"
          >
            Rester
          </button>
        </div>
      </Fenetre>
    </div>
  );
}