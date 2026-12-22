"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import type { CleCritere, Choix } from "@/lib/gazette/theme";
import { choisirTheme } from "./actions";

export type ThemePropose = {
  choix: Choix;
  nom: string;
  raison: string;
  titre: string;
  citation: string;
  couleurs: string[];
  vignettes: string[]; // URL des photos qui fondent le lien
};

// Le choix du thème : jusqu'à 3 liens trouvés entre les photos, ou un des 4 critères
export function ChoixTheme({
  idGazette,
  liens,
  criteres,
}: {
  idGazette: string;
  liens: ThemePropose[];
  criteres: (ThemePropose & { cle: CleCritere; libelle: string })[];
}) {
  const [choisi, setChoisi] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const cle = (c: Choix) => (c.type === "lien" ? `lien-${c.index}` : `critere-${c.cle}`);
  const tous = [...liens, ...criteres];
  const selection = tous.find((t) => cle(t.choix) === choisi);

  function valider() {
    if (!selection) return;
    setErreur(null);
    demarrer(async () => {
      const r = await choisirTheme(idGazette, selection.choix);
      if (!r.ok) setErreur(r.message ?? "Le choix n’a pas été enregistré.");
    });
  }

  return (
    <section aria-labelledby="titre-choix" className="flex flex-col gap-4 rounded-[24px] bg-carte p-5">
      <div className="flex flex-col gap-1">
        <h2 id="titre-choix" className="font-titre text-[22px] leading-tight font-semibold">
          Choisis le thème
        </h2>
        <p className="text-[13px] leading-relaxed text-doux">
          Le thème habille le numéro : titre de la une, couleurs, petits décors et citation de la dernière page.
        </p>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-[13px] font-semibold tracking-wide text-doux uppercase">
          {liens.length > 0 ? "Les liens trouvés entre vos photos" : "Aucun lien net entre les photos"}
        </legend>
        {liens.map((t) => (
          <Option key={cle(t.choix)} theme={t} coche={choisi === cle(t.choix)} onChoisir={() => setChoisi(cle(t.choix))} />
        ))}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-[13px] font-semibold tracking-wide text-doux uppercase">
          {liens.length > 0 ? "Ou sans tenir compte des liens" : "Choisis un thème"}
        </legend>
        {criteres.map((t) => (
          <Option
            key={cle(t.choix)}
            theme={t}
            surTitre={t.libelle}
            coche={choisi === cle(t.choix)}
            onChoisir={() => setChoisi(cle(t.choix))}
          />
        ))}
      </fieldset>

      {erreur && (
        <p role="alert" className="rounded-2xl bg-terracotta-clair p-3.5 text-[13px]">
          {erreur}
        </p>
      )}
      <button
        type="button"
        onClick={valider}
        disabled={!selection || enCours}
        className="sticky bottom-28 h-14 w-full rounded-[18px] bg-terracotta font-semibold text-white shadow-lg disabled:opacity-55"
      >
        {enCours ? "Enregistrement…" : selection ? `Composer avec « ${selection.nom} »` : "Choisis un thème"}
      </button>
    </section>
  );
}

function Option({
  theme,
  surTitre,
  coche,
  onChoisir,
}: {
  theme: ThemePropose;
  surTitre?: string;
  coche: boolean;
  onChoisir: () => void;
}) {
  return (
    <label
      className={`relative flex cursor-pointer flex-col gap-2 rounded-[20px] border-[1.5px] p-4 ${
        coche ? "border-terracotta bg-terracotta-clair/40" : "border-ligne"
      }`}
    >
      <input type="radio" name="theme" checked={coche} onChange={onChoisir} className="sr-only" />
      <span
        aria-hidden
        className={`absolute top-4 right-4 flex size-6 items-center justify-center rounded-full ${
          coche ? "bg-terracotta text-white" : "border-[1.5px] border-ligne"
        }`}
      >
        {coche && <Check className="size-4" strokeWidth={2.5} />}
      </span>
      {surTitre && <span className="pr-8 text-[12px] font-semibold text-terracotta">{surTitre}</span>}
      <span className="pr-8 font-titre text-[19px] leading-tight font-semibold">{theme.nom}</span>
      {theme.raison && <span className="text-[13px] leading-relaxed text-doux">{theme.raison}</span>}
      {theme.vignettes.length > 0 && (
        <span className="flex gap-1.5 overflow-hidden">
          {theme.vignettes.slice(0, 5).map((url, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={url} alt="" loading="lazy" className="size-12 shrink-0 rounded-lg object-cover" />
          ))}
          {theme.vignettes.length > 5 && (
            <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-ligne/60 text-[13px] text-doux">
              +{theme.vignettes.length - 5}
            </span>
          )}
        </span>
      )}
      <span className="flex flex-col gap-1 border-t border-ligne pt-2 text-[13px]">
        <span>
          <span className="text-doux">Une : </span>
          <span className="font-titre font-semibold">{theme.titre}</span>
        </span>
        {theme.citation && <span className="text-doux italic">« {theme.citation} »</span>}
      </span>
      {theme.couleurs.length > 0 && (
        <span className="flex gap-1" aria-hidden>
          {theme.couleurs.map((c) => (
            <span key={c} className="size-4 rounded-full border border-black/10" style={{ background: c }} />
          ))}
        </span>
      )}
    </label>
  );
}
