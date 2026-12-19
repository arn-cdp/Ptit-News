"use client";

import { useState, useTransition } from "react";
import { EllipsisVertical, ShieldCheck, ShieldOff, UserMinus, type LucideIcon } from "lucide-react";
import { Fenetre } from "@/components/ui/Fenetre";
import { Avatar } from "@/components/ui/Avatar";
import { changerRole, retirerMembre, type Resultat } from "./actions";

type MenuMembreProps = {
  idFamille: string;
  idMembre: string;
  prenom: string;
  role: string;
  peutNommer: boolean; // faux si la famille a déjà 2 gestionnaires
};

export function MenuMembre({ idFamille, idMembre, prenom, role, peutNommer }: MenuMembreProps) {
  const [ouvert, setOuvert] = useState(false);
  const [etape, setEtape] = useState<"choix" | "retrait">("choix");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const gestionnaire = role === "admin";
  const titreId = `menu-${idMembre}`;

  function fermer() {
    setOuvert(false);
    setEtape("choix");
    setErreur(null);
  }

  // Lance une Server Action ; ferme la fenêtre si tout s'est bien passé
  function lancer(action: () => Promise<Resultat>) {
    demarrer(async () => {
      const resultat = await action();
      if (resultat.ok) fermer();
      else setErreur(resultat.message ?? "Ça n'a pas marché.");
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        aria-label={`Actions pour ${prenom}`}
        className="ml-auto flex size-9 shrink-0 items-center justify-center rounded-full text-doux"
      >
        <EllipsisVertical aria-hidden className="size-5" />
      </button>

      <Fenetre ouverte={ouvert} onFermer={fermer} titreId={titreId} forme={etape === "choix" ? "feuille" : "centre"}>
        {etape === "choix" ? (
          // Écran 18 de la maquette : la feuille d'actions
          <div className="flex flex-col gap-4">
            <span aria-hidden className="mx-auto h-1 w-10 rounded-full bg-ligne" />
            <div className="flex items-center gap-3">
              <Avatar id={idMembre} prenom={prenom} />
              <div>
                <h2 id={titreId} className="font-titre text-[22px] leading-tight font-semibold">
                  {prenom}
                </h2>
                <p className="text-[13px] text-doux">{gestionnaire ? "Gestionnaire" : "Membre"}</p>
              </div>
            </div>

            <ul className="rounded-[20px] bg-carte px-4 py-1">
              {gestionnaire ? (
                <Option
                  icone={ShieldOff}
                  titre="Retirer le rôle de gestionnaire"
                  sousTitre={`${prenom} restera membre de la famille`}
                  onClick={() => lancer(() => changerRole(idFamille, idMembre, "member"))}
                  desactive={enCours}
                />
              ) : (
                <>
                  <Option
                    icone={ShieldCheck}
                    titre="Nommer gestionnaire"
                    sousTitre={peutNommer ? "2 gestionnaires maximum par famille" : "La famille a déjà 2 gestionnaires"}
                    onClick={() => lancer(() => changerRole(idFamille, idMembre, "admin"))}
                    desactive={enCours || !peutNommer}
                  />
                  <Option
                    icone={UserMinus}
                    titre="Retirer de la famille"
                    sousTitre={`${prenom} ne verra plus les souvenirs de la famille`}
                    onClick={() => setEtape("retrait")}
                    desactive={enCours}
                    danger
                  />
                </>
              )}
            </ul>

            {erreur && (
              <p role="alert" className="text-[13px] font-semibold text-terracotta">
                {erreur}
              </p>
            )}

            <button
              type="button"
              onClick={fermer}
              className="h-14 w-full rounded-[18px] border-[1.5px] border-ligne bg-carte font-semibold"
            >
              Annuler
            </button>
          </div>
        ) : (
          // Écran 30 de la maquette : la confirmation
          <div className="flex flex-col gap-3">
            <span className="flex size-14 items-center justify-center rounded-full bg-terracotta-clair text-terracotta">
              <UserMinus aria-hidden className="size-[26px]" />
            </span>
            <h2 id={titreId} className="font-titre text-[26px] leading-tight font-semibold">
              Retirer {prenom}&nbsp;?
            </h2>
            <p className="leading-relaxed text-doux">
              {prenom} ne verra plus les souvenirs de la famille. Pense ensuite à régénérer le code d’invitation.
            </p>
            {erreur && (
              <p role="alert" className="text-[13px] font-semibold text-terracotta">
                {erreur}
              </p>
            )}
            <button
              type="button"
              onClick={() => lancer(() => retirerMembre(idFamille, idMembre))}
              disabled={enCours}
              className="mt-2 h-14 w-full rounded-[18px] bg-terracotta font-semibold text-white disabled:opacity-55"
            >
              {enCours ? "Retrait…" : `Retirer ${prenom}`}
            </button>
            <button
              type="button"
              onClick={() => setEtape("choix")}
              className="h-14 w-full rounded-[18px] border-[1.5px] border-ligne bg-carte font-semibold"
            >
              Annuler
            </button>
          </div>
        )}
      </Fenetre>
    </>
  );
}

// Une ligne de la feuille d'actions
function Option({
  icone: Icone,
  titre,
  sousTitre,
  onClick,
  desactive,
  danger = false,
}: {
  icone: LucideIcon;
  titre: string;
  sousTitre: string;
  onClick: () => void;
  desactive: boolean;
  danger?: boolean;
}) {
  return (
    <li className="border-b border-ligne last:border-b-0">
      <button
        type="button"
        onClick={onClick}
        disabled={desactive}
        className="flex w-full items-center gap-3 py-3.5 text-left disabled:opacity-45"
      >
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
            danger ? "bg-terracotta-clair text-terracotta" : "bg-papier text-encre"
          }`}
        >
          <Icone aria-hidden className="size-5" />
        </span>
        <span className="flex flex-col">
          <span className={`text-[15px] font-semibold ${danger ? "text-terracotta" : ""}`}>{titre}</span>
          <span className="text-xs text-doux">{sousTitre}</span>
        </span>
      </button>
    </li>
  );
}