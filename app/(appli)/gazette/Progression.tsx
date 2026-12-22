"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleAlert, LoaderCircle } from "lucide-react";
import { ETAPES, type CleEtape } from "@/lib/gazette/etapes";
import { avancerComposition, reprendreComposition } from "./actions";

type Etat = { etape: CleEtape | "fini"; statut: string; erreur: string | null; ailleurs?: boolean };

// La composition étape par étape (C10) : l'écran demande l'étape suivante tant que le
// numéro est en cours. Fermer l'appli met la composition en pause ; elle reprend ici.
export function Progression({
  idGazette,
  etape,
  statut,
  erreur,
}: {
  idGazette: string;
  etape: CleEtape | "fini";
  statut: string;
  erreur: string | null;
}) {
  const router = useRouter();
  const [etat, setEtat] = useState<Etat>({ etape, statut, erreur });
  const enMarche = useRef(false);

  const boucler = useCallback(async () => {
    if (enMarche.current) return;
    enMarche.current = true;
    const travail = async () => {
      for (;;) {
        const r = await avancerComposition(idGazette);
        setEtat({ etape: r.etape, statut: r.statut, erreur: r.ok ? null : (r.message ?? null) });
        // Fin, erreur, ou l'analyse est faite et attend ton choix de thème
        if (!r.ok || r.statut !== "en_cours" || r.etape === "choix") return;
      }
    };
    try {
      // Un seul onglet compose à la fois sur cet appareil
      if (navigator.locks) {
        await navigator.locks.request(`gazette-${idGazette}`, { ifAvailable: true }, async (verrou) => {
          if (verrou) await travail();
          else setEtat((e) => ({ ...e, ailleurs: true }));
        });
      } else await travail();
    } catch {
      setEtat((e) => ({ ...e, erreur: "La connexion a été coupée. Reprends la composition." }));
    } finally {
      enMarche.current = false;
      router.refresh();
    }
  }, [idGazette, router]);

  // Démarre (ou reprend) tout seul à l'ouverture de l'écran
  useEffect(() => {
    if (statut !== "en_cours") return;
    const minuteur = setTimeout(() => void boucler(), 0);
    return () => clearTimeout(minuteur);
  }, [statut, boucler]);

  async function reprendre() {
    setEtat((e) => ({ ...e, erreur: null }));
    if (etat.statut === "erreur") {
      const r = await reprendreComposition(idGazette);
      if (!r.ok) return setEtat((e) => ({ ...e, erreur: r.message ?? "La reprise n’a pas marché." }));
      setEtat((e) => ({ ...e, statut: "en_cours" }));
    }
    void boucler();
  }

  const position = ETAPES.findIndex((e) => e.cle === etat.etape);
  const faites = etat.etape === "fini" ? ETAPES.length : position;

  return (
    <section aria-labelledby="titre-progression" className="flex flex-col gap-4 rounded-[24px] bg-carte p-5">
      <div className="flex flex-col gap-1">
        <h2 id="titre-progression" className="font-titre text-[22px] leading-tight font-semibold">
          Composition en cours
        </h2>
        <p className="text-[13px] leading-relaxed text-doux">
          Quelques minutes. Garde cet écran ouvert ; si tu le fermes, la composition reprendra ici à ton retour.
        </p>
      </div>

      <ol className="flex flex-col gap-2.5" aria-live="polite">
        {ETAPES.map((e, i) => {
          const faite = i < faites;
          const courante = i === faites && !etat.erreur;
          const enErreur = i === faites && !!etat.erreur;
          return (
            <li key={e.cle} className="flex items-center gap-3 text-[15px]">
              <span
                aria-hidden
                className={`flex size-7 shrink-0 items-center justify-center rounded-full ${
                  faite ? "bg-sauge text-encre" : enErreur ? "bg-terracotta-clair text-terracotta" : "border border-ligne"
                }`}
              >
                {faite && <Check className="size-4" strokeWidth={2.5} />}
                {courante && <LoaderCircle className="size-4 animate-spin text-terracotta" />}
                {enErreur && <CircleAlert className="size-4" />}
              </span>
              <span className={faite || courante ? "text-encre" : "text-doux"}>
                {e.libelle}
                <span className="sr-only">{faite ? " : faite" : courante ? " : en cours" : enErreur ? " : en erreur" : " : à venir"}</span>
              </span>
            </li>
          );
        })}
      </ol>

      {etat.ailleurs && !etat.erreur && (
        <p className="text-[13px] text-doux">La composition avance dans un autre onglet de cet appareil.</p>
      )}

      {etat.erreur && (
        <div className="flex flex-col gap-3">
          <p role="alert" className="rounded-2xl bg-terracotta-clair p-3.5 text-[13px] leading-relaxed">
            {etat.erreur}
          </p>
          <button
            type="button"
            onClick={reprendre}
            className="h-14 w-full rounded-[18px] bg-terracotta font-semibold text-white"
          >
            Reprendre la composition
          </button>
        </div>
      )}
    </section>
  );
}
