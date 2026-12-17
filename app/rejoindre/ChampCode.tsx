"use client";

import { useState } from "react";
import { CircleAlert } from "lucide-react";

// Met en forme pendant la saisie : « mrt4k2 » devient « MRT-4K2 »
function formater(valeur: string) {
  const brut = valeur.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  return brut.length > 3 ? `${brut.slice(0, 3)}-${brut.slice(3)}` : brut;
}

export function ChampCode({ valeurInitiale = "", erreur }: { valeurInitiale?: string; erreur?: string }) {
  const [valeur, setValeur] = useState(formater(valeurInitiale));

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="code" className="text-[13px] font-semibold">
        Code d'invitation
      </label>
      <input
        id="code"
        name="code"
        value={valeur}
        onChange={(e) => setValeur(formater(e.target.value))}
        placeholder="ABC-123"
        inputMode="text"
        autoCapitalize="characters"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={erreur ? "code-erreur" : undefined}
        className={`h-[60px] w-full rounded-2xl text-center font-titre text-[26px] font-semibold tracking-[0.3em] outline-none placeholder:text-ligne ${
          erreur
            ? "border-2 border-terracotta bg-terracotta-clair"
            : "border-[1.5px] border-ligne bg-carte focus:border-2 focus:border-terracotta"
        }`}
      />
      {erreur && (
        <p id="code-erreur" className="flex items-start gap-1.5 text-[13px] font-semibold text-terracotta">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {erreur}
        </p>
      )}
    </div>
  );
}