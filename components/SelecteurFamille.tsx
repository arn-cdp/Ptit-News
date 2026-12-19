"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, ChevronDown } from "lucide-react";
import { choisirFamille } from "@/lib/actions/famille";
import type { FamilleMembre } from "@/lib/famille-active";

export function SelecteurFamille({
  familles,
  idActive,
  libelle,
}: {
  familles: FamilleMembre[];
  idActive: string;
  libelle?: string; // texte affiché à la place de « Ta famille » / « Tes familles »
}) {
  const [ouvert, setOuvert] = useState(false);
  const [enCours, demarrer] = useTransition();
  const zone = useRef<HTMLDivElement>(null);

  // Fermer au clic à côté ou avec la touche Échap
  useEffect(() => {
    if (!ouvert) return;
    function clicDehors(e: MouseEvent) {
      if (zone.current && !zone.current.contains(e.target as Node)) setOuvert(false);
    }
    function echap(e: KeyboardEvent) {
      if (e.key === "Escape") setOuvert(false);
    }
    document.addEventListener("mousedown", clicDehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("mousedown", clicDehors);
      document.removeEventListener("keydown", echap);
    };
  }, [ouvert]);

  const etiquette = "text-[11px] font-semibold uppercase tracking-[0.12em] text-doux";

  // Une seule famille : simple étiquette, pas de menu
  if (familles.length < 2) {
    return <p className={etiquette}>{libelle ?? "Ta famille"}</p>;
  }

  function choisir(id: string) {
    demarrer(async () => {
      await choisirFamille(id);
      setOuvert(false);
    });
  }

  return (
    <div ref={zone} className="relative">
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-controls="menu-familles"
        className={`flex items-center gap-1 ${etiquette}`}
      >
        {libelle ?? "Tes familles"}
        <ChevronDown aria-hidden className={`size-3.5 transition-transform ${ouvert ? "rotate-180" : ""}`} />
      </button>

      {ouvert && (
        <div
          id="menu-familles"
          className="absolute top-7 left-0 z-20 w-[280px] rounded-[20px] bg-carte px-4 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
        >
          <ul>
            {familles.map((f) => {
              const estActive = f.id === idActive;
              return (
                <li key={f.id} className="border-b border-ligne last:border-b-0">
                  <button
                    type="button"
                    onClick={() => choisir(f.id)}
                    disabled={enCours}
                    aria-current={estActive ? "true" : undefined}
                    className="flex w-full items-center gap-3 py-3 text-left disabled:opacity-55"
                  >
                    <span className="flex flex-1 flex-col">
                      <span className="text-[15px] font-semibold">{f.nom}</span>
                      <span className="text-xs text-doux">{f.role === "admin" ? "Gestionnaire" : "Membre"}</span>
                    </span>
                    {estActive && <Check aria-hidden className="size-[18px] text-terracotta" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="pt-1 pb-1 text-xs text-doux">2 familles sur 2 au maximum</p>
        </div>
      )}
    </div>
  );
}