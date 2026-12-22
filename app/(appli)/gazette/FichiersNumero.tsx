"use client";

import { useState } from "react";
import { BookOpen, Printer, Share2 } from "lucide-react";

// Le numéro validé : l'ouvrir, le partager (le fichier lui-même, pas un lien qui expire),
// ou télécharger le fichier pour l'imprimeur. Les adresses sont temporaires (1 h).
export function FichiersNumero({
  ecran,
  imprimeur,
  nomFichier,
  titre,
}: {
  ecran: string;
  imprimeur: string;
  nomFichier: string;
  titre: string;
}) {
  const [etat, setEtat] = useState<"repos" | "preparation" | "erreur">("repos");

  async function partager() {
    setEtat("preparation");
    try {
      const reponse = await fetch(ecran);
      if (!reponse.ok) throw new Error("lecture");
      const fichier = new File([await reponse.blob()], nomFichier, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [fichier] })) {
        await navigator.share({ files: [fichier], title: titre });
      } else {
        // Pas de partage de fichier (ordinateur) : on le télécharge
        const lien = document.createElement("a");
        lien.href = URL.createObjectURL(fichier);
        lien.download = nomFichier;
        lien.click();
        URL.revokeObjectURL(lien.href);
      }
      setEtat("repos");
    } catch (erreur) {
      // Fermer la feuille de partage n'est pas une erreur
      setEtat(erreur instanceof DOMException && erreur.name === "AbortError" ? "repos" : "erreur");
    }
  }

  const bouton = "flex h-14 w-full items-center justify-center gap-2 rounded-[18px] font-semibold";
  return (
    <section aria-label="Le numéro en PDF" className="flex flex-col gap-3">
      <a href={ecran} target="_blank" rel="noopener" className={`${bouton} bg-terracotta text-white`}>
        <BookOpen aria-hidden className="size-5" />
        Ouvrir le numéro
      </a>
      <button
        type="button"
        onClick={partager}
        disabled={etat === "preparation"}
        className={`${bouton} border-[1.5px] border-ligne bg-carte disabled:opacity-55`}
      >
        <Share2 aria-hidden className="size-5" />
        {etat === "preparation" ? "Préparation…" : "Partager"}
      </button>
      <a href={imprimeur} className={`${bouton} border-[1.5px] border-ligne bg-carte`}>
        <Printer aria-hidden className="size-5" />
        Fichier pour l’imprimeur
      </a>
      {etat === "erreur" && (
        <p role="alert" className="rounded-2xl bg-terracotta-clair p-3.5 text-[13px]">
          Le partage n’a pas marché. Recharge la page et réessaie.
        </p>
      )}
      <p className="text-center text-[12px] leading-relaxed text-doux">
        Le fichier pour l’imprimeur est au format 216 × 303 mm, avec 3 mm de fond perdu.
      </p>
    </section>
  );
}
