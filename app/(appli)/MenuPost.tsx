"use client";

import { useState, useTransition } from "react";
import { EllipsisVertical, Pencil, Trash2, type LucideIcon } from "lucide-react";
import { Fenetre } from "@/components/ui/Fenetre";
import { modifierLegende, supprimerPost, type ResultatPost } from "./actions";

const LEGENDE_MAX = 300;

type MenuPostProps = {
  idPost: string;
  legende: string;
  prenom: string; // prénom de l'auteur
  estAuteur: boolean;
  peutSupprimer: boolean; // auteur, ou gestionnaire de la famille
};

// Menu « ⋯ » d'un post : modifier sa légende, supprimer (issues #51 et #52)
export function MenuPost({ idPost, legende, prenom, estAuteur, peutSupprimer }: MenuPostProps) {
  const [ouvert, setOuvert] = useState(false);
  const [etape, setEtape] = useState<"choix" | "modifier" | "supprimer">("choix");
  const [texte, setTexte] = useState(legende);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const titreId = `menu-post-${idPost}`;
  const moderation = !estAuteur; // un gestionnaire supprime le post de quelqu'un d'autre

  function fermer() {
    setOuvert(false);
    setEtape("choix");
    setErreur(null);
    setTexte(legende);
  }

  // Lance une Server Action ; ferme la fenêtre si tout s'est bien passé
  function lancer(action: () => Promise<ResultatPost>) {
    demarrer(async () => {
      const resultat = await action();
      if (resultat.ok) fermer();
      else setErreur(resultat.message ?? "Ça n’a pas marché.");
    });
  }

  const boutonPrincipal = "mt-2 h-14 w-full rounded-[18px] bg-terracotta font-semibold text-white disabled:opacity-55";
  const boutonSecondaire = "h-14 w-full rounded-[18px] border-[1.5px] border-ligne bg-carte font-semibold";

  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        aria-label={estAuteur ? "Actions sur ton post" : `Actions sur le post de ${prenom}`}
        className="flex size-9 shrink-0 items-center justify-center rounded-full text-doux"
      >
        <EllipsisVertical aria-hidden className="size-5" />
      </button>

      <Fenetre ouverte={ouvert} onFermer={fermer} titreId={titreId} forme={etape === "choix" ? "feuille" : "centre"}>
        {etape === "choix" && (
          <div className="flex flex-col gap-4">
            <span aria-hidden className="mx-auto h-1 w-10 rounded-full bg-ligne" />
            <h2 id={titreId} className="font-titre text-[22px] leading-tight font-semibold">
              {estAuteur ? "Ton post" : `Post de ${prenom}`}
            </h2>
            <ul className="rounded-[20px] bg-carte px-4 py-1">
              {estAuteur && (
                <Option icone={Pencil} titre="Modifier la légende" onClick={() => {
                    setTexte(legende); // la légende affichée, à jour
                    setEtape("modifier");
                  }} />
              )}
              {peutSupprimer && (
                <Option
                  icone={Trash2}
                  titre={moderation ? "Supprimer (modération)" : "Supprimer le post"}
                  onClick={() => setEtape("supprimer")}
                  danger
                />
              )}
            </ul>
            <button type="button" onClick={fermer} className={boutonSecondaire}>
              Annuler
            </button>
          </div>
        )}

        {etape === "modifier" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              lancer(() => modifierLegende(idPost, texte));
            }}
            className="flex flex-col gap-3"
          >
            <div className="flex items-baseline justify-between">
              <h2 id={titreId} className="font-titre text-[26px] leading-tight font-semibold">
                Modifier la légende
              </h2>
              <span className={`text-xs ${texte.length >= LEGENDE_MAX ? "font-semibold text-terracotta" : "text-doux"}`}>
                {texte.length}/{LEGENDE_MAX}
              </span>
            </div>
            <label htmlFor={`legende-${idPost}`} className="sr-only">
              Légende
            </label>
            <textarea
              id={`legende-${idPost}`}
              value={texte}
              onChange={(e) => setTexte(e.target.value.slice(0, LEGENDE_MAX))}
              maxLength={LEGENDE_MAX}
              rows={4}
              className="w-full resize-none rounded-[18px] border-[1.5px] border-ligne bg-carte px-4 py-3 text-base leading-relaxed outline-none focus:border-2 focus:border-terracotta"
            />
            {erreur && (
              <p role="alert" className="text-[13px] font-semibold text-terracotta">
                {erreur}
              </p>
            )}
            <button type="submit" disabled={enCours || !texte.trim()} className={boutonPrincipal}>
              {enCours ? "Enregistrement…" : "Enregistrer"}
            </button>
            <button type="button" onClick={fermer} className={boutonSecondaire}>
              Annuler
            </button>
          </form>
        )}

        {etape === "supprimer" && (
          <div className="flex flex-col gap-3">
            <span className="flex size-14 items-center justify-center rounded-full bg-terracotta-clair text-terracotta">
              <Trash2 aria-hidden className="size-[26px]" />
            </span>
            <h2 id={titreId} className="font-titre text-[26px] leading-tight font-semibold">
              {moderation ? `Supprimer le post de ${prenom}\u00a0?` : "Supprimer ton post\u00a0?"}
            </h2>
            <p className="leading-relaxed text-doux">
              {moderation
                ? `En tant que gestionnaire, tu peux retirer ce post. Il disparaîtra du mur et de la gazette pour toute la famille. Pense à prévenir ${prenom}.`
                : "La photo et la légende disparaîtront du mur et de la gazette. Ce n’est pas réversible."}
            </p>
            {erreur && (
              <p role="alert" className="text-[13px] font-semibold text-terracotta">
                {erreur}
              </p>
            )}
            <button
              type="button"
              onClick={() => lancer(() => supprimerPost(idPost))}
              disabled={enCours}
              className={boutonPrincipal}
            >
              {enCours ? "Suppression…" : "Supprimer"}
            </button>
            <button type="button" onClick={fermer} className={boutonSecondaire}>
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
  onClick,
  danger = false,
}: {
  icone: LucideIcon;
  titre: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <li className="border-b border-ligne last:border-b-0">
      <button type="button" onClick={onClick} className="flex w-full items-center gap-3 py-3.5 text-left">
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
            danger ? "bg-terracotta-clair text-terracotta" : "bg-papier text-encre"
          }`}
        >
          <Icone aria-hidden className="size-5" />
        </span>
        <span className={`text-[15px] font-semibold ${danger ? "text-terracotta" : ""}`}>{titre}</span>
      </button>
    </li>
  );
}
