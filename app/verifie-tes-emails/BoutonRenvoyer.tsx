"use client";

import { useEffect, useState, useTransition } from "react";
import { renvoyerEmail } from "./actions";

// « Rien reçu ? » avec un compte à rebours de 60 s entre deux envois
export function BoutonRenvoyer() {
  const [reste, setReste] = useState(60);
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  useEffect(() => {
    if (reste <= 0) return;
    const minuteur = setTimeout(() => setReste((r) => r - 1), 1000);
    return () => clearTimeout(minuteur);
  }, [reste]);

  function renvoyer() {
    demarrer(async () => {
      const resultat = await renvoyerEmail();
      setMessage(resultat.message);
      if (resultat.ok) setReste(60);
    });
  }

  return (
    <div className="flex flex-col gap-1 text-sm">
      <p className="text-doux">
        Rien reçu ?{" "}
        {reste > 0 ? (
          <span className="font-semibold text-terracotta">
            Renvoyer l'e-mail dans 0:{String(reste).padStart(2, "0")}
          </span>
        ) : (
          <button
            type="button"
            onClick={renvoyer}
            disabled={enCours}
            className="font-semibold text-terracotta disabled:opacity-55"
          >
            Renvoyer l'e-mail
          </button>
        )}
      </p>
      {message && (
        <p role="status" className="text-doux">
          {message}
        </p>
      )}
    </div>
  );
}