"use client";

import { useEffect, useRef } from "react";

type FenetreProps = {
  ouverte: boolean;
  onFermer: () => void;
  titreId: string;
  forme?: "feuille" | "centre"; // feuille = collée en bas de l'écran
  children: React.ReactNode;
};

// Fenêtre modale basée sur l'élément <dialog> du navigateur
export function Fenetre({ ouverte, onFermer, titreId, forme = "feuille", children }: FenetreProps) {
  const ref = useRef<HTMLDialogElement>(null);

  // Ouvre ou ferme le <dialog> quand « ouverte » change
  useEffect(() => {
    const dialogue = ref.current;
    if (!dialogue) return;
    if (ouverte && !dialogue.open) dialogue.showModal();
    if (!ouverte && dialogue.open) dialogue.close();
  }, [ouverte]);

  const styleForme =
    forme === "feuille"
      ? "mx-auto mt-auto mb-0 w-full max-w-md rounded-t-[28px] px-6 pt-3 pb-8"
      : "m-auto w-[calc(100%-48px)] max-w-sm rounded-[28px] p-6";

  return (
    <dialog
      ref={ref}
      aria-labelledby={titreId}
      onClose={onFermer}
      // Clic sur le voile (en dehors du contenu) : on ferme
      onClick={(e) => {
        if (e.target === e.currentTarget) onFermer();
      }}
      className={`bg-papier text-encre backdrop:bg-encre/45 ${styleForme}`}
    >
      {children}
    </dialog>
  );
}