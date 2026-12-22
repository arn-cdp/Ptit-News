"use client";

import { useState, useTransition } from "react";
import { PenLine, RefreshCw, SquarePen, type LucideIcon } from "lucide-react";
import { Fenetre } from "@/components/ui/Fenetre";
import type { TexteDeLaPage } from "@/lib/gazette/retouche";
import { corrigerTexte, refairePage, type Resultat } from "./actions";

export type PageApercu = { numero: number; url: string | null; textes: TexteDeLaPage[] };

// L'aperçu du numéro : des IMAGES des pages, jamais le HTML de l'IA (choix C9).
// Le gestionnaire peut corriger un texte de la rédaction ou refaire une page.
export function ApercuPages({
  idGazette,
  pages,
  modifiable,
  refaitesRestantes,
}: {
  idGazette: string;
  pages: PageApercu[];
  modifiable: boolean;
  refaitesRestantes: number;
}) {
  return (
    <ol className="flex flex-col gap-6">
      {pages.map((page) => (
        <li key={page.numero} className="flex flex-col gap-2">
          {page.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL signée, pas de next/image (C11)
            <img
              src={page.url}
              alt={`Page ${page.numero} du numéro`}
              loading={page.numero <= 2 ? "eager" : "lazy"}
              width={816}
              height={1145}
              className="aspect-[216/303] w-full rounded-[6px] bg-carte object-cover shadow-[0_6px_22px_rgba(29,27,24,0.14)]"
            />
          ) : (
            <div className="flex aspect-[216/303] w-full items-center justify-center rounded-[6px] bg-carte text-sm text-doux">
              Image indisponible
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-[13px] text-doux">Page {page.numero}</span>
            {modifiable && <MenuPage idGazette={idGazette} page={page} refaitesRestantes={refaitesRestantes} />}
          </div>
        </li>
      ))}
    </ol>
  );
}

function MenuPage({ idGazette, page, refaitesRestantes }: { idGazette: string; page: PageApercu; refaitesRestantes: number }) {
  const [ouvert, setOuvert] = useState(false);
  const [vue, setVue] = useState<"choix" | "textes" | "texte" | "refaire">("choix");
  const [choisi, setChoisi] = useState<TexteDeLaPage | null>(null);
  const [saisie, setSaisie] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const titreId = `page-${page.numero}`;

  function fermer() {
    if (enCours) return; // on attend la fin du rendu
    setOuvert(false);
    setVue("choix");
    setErreur(null);
    setSaisie("");
  }

  function lancer(action: () => Promise<Resultat>) {
    setErreur(null);
    demarrer(async () => {
      const r = await action();
      if (r.ok) {
        setOuvert(false);
        setVue("choix");
        setSaisie("");
      } else setErreur(r.message ?? "Ça n’a pas marché.");
    });
  }

  const principal = "h-14 w-full rounded-[18px] bg-terracotta font-semibold text-white disabled:opacity-55";
  const secondaire = "h-14 w-full rounded-[18px] border-[1.5px] border-ligne bg-carte font-semibold";
  const champ = "w-full rounded-[16px] border-[1.5px] border-ligne bg-carte p-3.5 text-base leading-relaxed outline-none focus:border-terracotta";

  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        className="flex h-10 items-center gap-1.5 rounded-full border border-ligne bg-carte px-3.5 text-[13px] font-semibold"
      >
        <SquarePen aria-hidden className="size-4" />
        Modifier<span className="sr-only"> la page {page.numero}</span>
      </button>

      <Fenetre ouverte={ouvert} onFermer={fermer} titreId={titreId} forme={vue === "choix" ? "feuille" : "centre"}>
        <div className="flex flex-col gap-4">
          {vue === "choix" && <span aria-hidden className="mx-auto h-1 w-10 rounded-full bg-ligne" />}
          <h2 id={titreId} className="font-titre text-[22px] leading-tight font-semibold">
            {vue === "refaire" ? `Refaire la page ${page.numero}` : `Page ${page.numero}`}
          </h2>

          {vue === "choix" && (
            <ul className="rounded-[20px] bg-carte px-4 py-1">
              {page.textes.length > 0 && (
                <Option icone={PenLine} titre="Corriger un texte" detail="Titres et petites phrases de la rédaction" onClick={() => setVue("textes")} />
              )}
              <Option
                icone={RefreshCw}
                titre="Refaire cette page"
                detail={refaitesRestantes > 0 ? `Avec ta consigne · encore ${refaitesRestantes} possible${refaitesRestantes > 1 ? "s" : ""}` : "Plus possible pour cette composition"}
                onClick={() => setVue("refaire")}
                desactive={refaitesRestantes <= 0}
              />
            </ul>
          )}

          {vue === "textes" && (
            <>
              <p className="text-[13px] leading-relaxed text-doux">
                Les légendes, prénoms et dates viennent des posts : ils se corrigent depuis le post lui-même.
              </p>
              <ul className="flex max-h-[50dvh] flex-col gap-2 overflow-y-auto">
                {page.textes.map((t) => (
                  <li key={t.index}>
                    <button
                      type="button"
                      onClick={() => {
                        setChoisi(t);
                        setSaisie(t.texte);
                        setVue("texte");
                      }}
                      className="w-full rounded-[16px] bg-carte p-3.5 text-left text-[15px] leading-snug"
                    >
                      {t.texte}
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => setVue("choix")} className={secondaire}>
                Retour
              </button>
            </>
          )}

          {vue === "texte" && choisi && (
            <>
              <label className="flex flex-col gap-2 text-[13px] font-semibold">
                Nouveau texte
                <textarea value={saisie} onChange={(e) => setSaisie(e.target.value)} maxLength={400} rows={3} className={champ} />
              </label>
              {erreur && <Alerte>{erreur}</Alerte>}
              <button
                type="button"
                disabled={enCours || saisie.trim() === "" || saisie.trim() === choisi.texte}
                onClick={() => lancer(() => corrigerTexte(idGazette, page.numero, choisi.index, saisie))}
                className={principal}
              >
                {enCours ? "Mise à jour de la page…" : "Enregistrer"}
              </button>
              <button type="button" disabled={enCours} onClick={() => setVue("textes")} className={secondaire}>
                Retour
              </button>
            </>
          )}

          {vue === "refaire" && (
            <>
              <label className="flex flex-col gap-2 text-[13px] font-semibold">
                Que faut-il changer ?
                <textarea
                  value={saisie}
                  onChange={(e) => setSaisie(e.target.value)}
                  maxLength={300}
                  rows={4}
                  placeholder="Par exemple : la photo en plus grand, le titre en bas."
                  className={champ}
                />
              </label>
              <p className="text-[13px] leading-relaxed text-doux">
                L’IA garde les mêmes photos et les légendes telles quelles. Compte environ une minute.
              </p>
              {erreur && <Alerte>{erreur}</Alerte>}
              <button
                type="button"
                disabled={enCours || saisie.trim().length < 3}
                onClick={() => lancer(() => refairePage(idGazette, page.numero, saisie))}
                className={principal}
              >
                {enCours ? "L’IA refait la page…" : "Refaire la page"}
              </button>
              <button type="button" disabled={enCours} onClick={() => setVue("choix")} className={secondaire}>
                Retour
              </button>
            </>
          )}
        </div>
      </Fenetre>
    </>
  );
}

function Option({
  icone: Icone,
  titre,
  detail,
  onClick,
  desactive = false,
}: {
  icone: LucideIcon;
  titre: string;
  detail: string;
  onClick: () => void;
  desactive?: boolean;
}) {
  return (
    <li className="border-b border-ligne last:border-b-0">
      <button type="button" onClick={onClick} disabled={desactive} className="flex w-full items-center gap-3 py-3.5 text-left disabled:opacity-45">
        <Icone aria-hidden className="size-5 shrink-0" />
        <span className="flex flex-col">
          <span className="font-semibold">{titre}</span>
          <span className="text-[13px] text-doux">{detail}</span>
        </span>
      </button>
    </li>
  );
}

function Alerte({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded-2xl bg-terracotta-clair p-3.5 text-[13px] leading-relaxed">
      {children}
    </p>
  );
}
