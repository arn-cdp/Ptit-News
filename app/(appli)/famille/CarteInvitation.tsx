"use client";

import { useState, useTransition } from "react";
import { Copy, Check, Share, RefreshCw } from "lucide-react";
import { regenererCode } from "./actions";

// « MRT4K2 » → « MRT-4K2 » (le tiret n'est que pour la lecture)
function formater(code: string) {
  return code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code;
}

export function CarteInvitation({
  idFamille,
  nomFamille,
  code,
}: {
  idFamille: string;
  nomFamille: string;
  code: string;
}) {
  const [copie, setCopie] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  // Calculé au clic : window n'existe que dans le navigateur
  const lien = () => `${window.location.origin}/rejoindre/${code}`;

  async function copier() {
    try {
      await navigator.clipboard.writeText(formater(code));
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch {
      setMessage("La copie n'a pas marché : note le code à la main.");
    }
  }

  async function partager() {
    const texte = `Rejoins la famille ${nomFamille} sur P'tit News, notre gazette de famille !`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "P'tit News", text: texte, url: lien() });
      } catch (e) {
        // Menu de partage fermé sans partager : ce n'est pas une erreur
        if ((e as Error).name !== "AbortError") setMessage("Le partage n'a pas marché.");
      }
    } else {
      // Ordinateur sans menu de partage : on copie le lien
      await navigator.clipboard.writeText(`${texte} ${lien()}`);
      setMessage("Lien copié : colle-le dans un message.");
    }
  }

  function regenerer() {
    demarrer(async () => {
      const resultat = await regenererCode(idFamille);
      setMessage(resultat.message);
      setConfirmer(false);
    });
  }

  return (
    <section aria-labelledby="titre-invitation" className="flex flex-col gap-3 rounded-3xl bg-terracotta-clair p-[18px]">
      <div className="flex items-center justify-between gap-2">
        <h2 id="titre-invitation" className="text-[15px] font-semibold">
          Inviter un proche
        </h2>
        <span className="rounded-full bg-carte px-3 py-1.5 text-xs font-semibold text-doux">Gestionnaire</span>
      </div>

      <p className="font-titre text-[34px] font-semibold tracking-[0.15em] text-terracotta">{formater(code)}</p>

      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={copier}
          className="flex h-[42px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-carte text-sm font-semibold"
        >
          {copie ? <Check aria-hidden className="size-[18px]" /> : <Copy aria-hidden className="size-[18px]" />}
          {copie ? "Copié !" : "Copier"}
        </button>
        <button
          type="button"
          onClick={partager}
          className="flex h-[42px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-terracotta text-sm font-semibold text-white"
        >
          <Share aria-hidden className="size-[18px]" />
          Partager le lien
        </button>
      </div>

      {!confirmer ? (
        <button
          type="button"
          onClick={() => setConfirmer(true)}
          className="flex w-fit items-center gap-1.5 text-[13px] font-semibold text-doux"
        >
          <RefreshCw aria-hidden className="size-4" />
          Régénérer le code
        </button>
      ) : (
        <div className="flex flex-col gap-2 rounded-2xl bg-carte p-3 text-[13px]">
          <p>L’ancien code et les liens déjà envoyés ne marcheront plus. On continue ?</p>
          <div className="flex gap-4">
            <button
              type="button"
              onClick={regenerer}
              disabled={enCours}
              className="font-semibold text-terracotta disabled:opacity-55"
            >
              {enCours ? "Changement…" : "Changer le code"}
            </button>
            <button type="button" onClick={() => setConfirmer(false)} className="font-semibold text-doux">
              Annuler
            </button>
          </div>
        </div>
      )}

      {message && (
        <p role="status" className="text-[13px] text-encre">
          {message}
        </p>
      )}
    </section>
  );
}