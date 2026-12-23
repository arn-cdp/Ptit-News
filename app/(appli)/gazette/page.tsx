import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { BookOpen, CircleCheck, Sparkles, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { lireFamilleActive } from "@/lib/famille-active";
import { ecart, lireMois, moisCourant, moisDe, nomMois, premierJour } from "@/lib/mois";
import { Note } from "@/components/ui/Note";
import { BUCKET_GAZETTES } from "@/lib/gazette/donnees";
import { estCompositeur, etapeDe, familleAutorisee, pagesDe, REFAITES_MAX, type HistoireStockee } from "@/lib/gazette/composition";
import { CRITERES } from "@/lib/gazette/theme";
import { urlsMiniatures } from "@/lib/photos";
import { textesDeLaPage } from "@/lib/gazette/retouche";
import { EnTeteNumero } from "../EnTeteNumero";
import { Progression } from "./Progression";
import { BoutonComposer } from "./BoutonComposer";
import { BoutonValider } from "./BoutonValider";
import { ApercuPages, type PageApercu } from "./ApercuPages";
import { ChoixTheme, type ThemePropose } from "./ChoixTheme";
import { FichiersNumero } from "./FichiersNumero";

// Chaque étape de la composition est une Server Action de cette page : 300 s au plus (C10)
export const maxDuration = 300;

const COMPOSITIONS_MAX = 5;

type Props = { searchParams: Promise<{ [cle: string]: string | string[] | undefined }> };

// L'écran La Gazette (L4-11) : composer, suivre, relire et valider le numéro du mois.
// Seul l'administrateur de P’tit News (GAZETTE_IA_COMPOSITEURS) compose. Tous les autres
// membres, gestionnaires compris, voient le numéro une fois validé.
export default function GazettePage({ searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 pt-6 pb-6">
      <Suspense fallback={<Squelette />}>
        <Gazette searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Gazette({ searchParams }: Props) {
  const supabase = await createClient();
  const [{ familles, active: membre }, parametres, { data: auth }] = await Promise.all([
    lireFamilleActive(),
    searchParams,
    supabase.auth.getClaims(),
  ]);
  // Compose : l'administrateur de P’tit News, pour toutes les familles (la base le vérifie aussi)
  const compositeur = estCompositeur(auth?.claims?.sub);

  // L'administrateur peut ouvrir n'importe quelle famille : /gazette?famille=…
  const demandee = typeof parametres.famille === "string" && /^[0-9a-f-]{36}$/i.test(parametres.famille) ? parametres.famille : null;
  let autre: { id: string; nom: string } | null = null;
  if (compositeur && demandee && demandee !== membre?.id) {
    const { data } = await supabase.from("families").select("id, name").eq("id", demandee).maybeSingle();
    if (data) autre = { id: data.id, nom: data.name };
  }
  const active = autre ?? membre;
  if (!active) redirect(compositeur ? "/gazette/familles" : "/bienvenue");

  const { data: famille } = await supabase.from("families").select("created_at").eq("id", active.id).single();
  const courant = moisCourant();
  const premier = famille ? moisDe(famille.created_at) : courant;
  const demande = lireMois(parametres.mois);
  const mois = demande && ecart(premier, demande) >= 0 && ecart(demande, courant) >= 0 ? demande : courant;
  const nomDuMois = nomMois(mois, false);

  const [{ data: lue }, { data: valides }, { count: nbPhotos }] = await Promise.all([
    supabase
      .from("gazettes")
      .select("*")
      .eq("family_id", active.id)
      .eq("issue_month", premierJour(mois))
      .maybeSingle(),
    supabase
      .from("gazettes")
      .select("id, issue_month")
      .eq("family_id", active.id)
      .eq("statut", "valide")
      .order("issue_month", { ascending: false }),
    supabase
      .from("posts")
      .select("id", { count: "exact", head: true })
      .eq("family_id", active.id)
      .eq("issue_month", premierJour(mois)),
  ]);

  // Un gestionnaire voit aussi le numéro en cours (RLS) : on ne le montre qu'au compositeur
  const gazette = lue && (compositeur || lue.statut === "valide") ? lue : null;

  // L'aperçu : images des pages (URL signées, 1 h), et pour le gestionnaire les textes corrigeables
  let pages: PageApercu[] = [];
  const stockees = gazette ? pagesDe(gazette) : null;
  if (gazette && stockees?.images?.length && (gazette.statut === "a_relire" || gazette.statut === "valide")) {
    const { data: urls } = await supabase.storage.from(BUCKET_GAZETTES).createSignedUrls(stockees.images, 3600);
    pages = stockees.images.map((_, i) => ({
      numero: i + 1,
      url: urls?.[i]?.signedUrl ?? null,
      textes: gazette.statut === "a_relire" ? textesDeLaPage(stockees.finales?.[i]?.html ?? "") : [],
    }));
  }
  // Les PDF du numéro validé : adresses temporaires (1 h), le fichier imprimeur en téléchargement
  let fichiers: { ecran: string; imprimeur: string; nomFichier: string } | null = null;
  if (gazette?.statut === "valide" && gazette.pdf_ecran && gazette.pdf_imprimeur) {
    const nom = `P’tit News n°${ecart(premier, mois) + 1} - ${nomDuMois}`;
    const [ecran, imprimeur] = await Promise.all([
      supabase.storage.from(BUCKET_GAZETTES).createSignedUrl(gazette.pdf_ecran, 3600),
      supabase.storage.from(BUCKET_GAZETTES).createSignedUrl(gazette.pdf_imprimeur, 3600, { download: `${nom} - imprimeur.pdf` }),
    ]);
    if (ecran.data && imprimeur.data) {
      fichiers = { ecran: ecran.data.signedUrl, imprimeur: imprimeur.data.signedUrl, nomFichier: `${nom}.pdf` };
    }
  }

  const restantes = COMPOSITIONS_MAX - (gazette?.compositions ?? 0);
  const autorisee = familleAutorisee(active.id);
  const etape = gazette ? etapeDe(gazette) : null;

  // Le choix du thème : les propositions de l'analyse, avec les photos qui fondent chaque lien
  let choix: { liens: ThemePropose[]; criteres: (ThemePropose & { cle: (typeof CRITERES)[number]["cle"]; libelle: string })[] } | null = null;
  if (gazette && gazette.statut === "en_cours" && etape === "choix") {
    const { analyse, sources } = gazette.histoire as unknown as HistoireStockee;
    const chemins = new Map(sources.map((s) => [s.id, s.chemin]));
    const urls = await urlsMiniatures(supabase, analyse.liens.flatMap((l) => l.photos.map((id) => chemins.get(id))));
    const vers = (t: (typeof analyse.liens)[number]) => ({
      nom: t.nom,
      raison: t.raison,
      titre: t.titre_une,
      citation: t.citation.texte,
      couleurs: t.couleurs,
      vignettes: t.photos.flatMap((id) => {
        const url = urls.get(chemins.get(id) ?? "");
        return url ? [url] : [];
      }),
    });
    choix = {
      liens: analyse.liens.map((l, index) => ({ ...vers(l), choix: { type: "lien" as const, index } })),
      criteres: CRITERES.map((c) => ({ ...vers(analyse.criteres[c.cle]), raison: "", cle: c.cle, libelle: c.libelle, choix: { type: "critere" as const, cle: c.cle } })),
    };
  }

  return (
    <>
      <EnTeteNumero
        familles={autre ? [{ id: autre.id, nom: autre.nom, role: "admin" as const }] : familles}
        idActive={active.id}
        nomFamille={active.nom}
        mois={mois}
        premier={premier}
        courant={courant}
        chemin="/gazette"
        famille={autre?.id}
      />

      {compositeur && (
        <Link href="/gazette/familles" className="flex items-center gap-2 self-start text-[14px] font-semibold text-terracotta">
          <Users aria-hidden className="size-4" />
          Toutes les familles
        </Link>
      )}

      {/* Les autres membres, gestionnaires compris : seulement un numéro validé */}
      {!compositeur && !gazette && (
        <section className="flex flex-col gap-3 rounded-[24px] bg-carte p-5">
          <h2 className="font-titre text-[22px] leading-tight font-semibold">Le numéro de {nomDuMois}</h2>
          <Note icone={BookOpen}>
            {mois === courant
              ? `Il est en préparation. Il paraîtra au début du mois prochain, avec les photos publiées en ${nomDuMois}.`
              : "Ce numéro n’a pas été publié."}
          </Note>
          {mois === courant && (
            <p className="text-[15px] leading-relaxed text-doux">
              {nbPhotos
                ? `${nbPhotos} photo${nbPhotos > 1 ? "s" : ""} déjà publiée${nbPhotos > 1 ? "s" : ""} ce mois-ci.`
                : "Aucune photo publiée pour l’instant ce mois-ci."}{" "}
              <Link href="/publier" className="font-semibold text-terracotta underline-offset-2 hover:underline">
                Publier une photo
              </Link>
            </p>
          )}
        </section>
      )}

      {/* L'administrateur : composer le numéro */}
      {compositeur && !gazette && (
        <section className="flex flex-col gap-4 rounded-[24px] bg-carte p-5">
          <h2 className="font-titre text-[22px] leading-tight font-semibold">Le numéro de {nomDuMois}</h2>
          <p className="text-[15px] leading-relaxed text-doux">
            {nbPhotos ? `${nbPhotos} photo${nbPhotos > 1 ? "s" : ""} publiée${nbPhotos > 1 ? "s" : ""} ce mois-ci. ` : ""}
            L’IA regarde les photos et te propose des thèmes. Tu choisis, puis elle met les photos en page.
          </p>
          {!autorisee ? (
            <Note icone={Sparkles}>La composition par l’IA n’est pas encore ouverte pour ta famille.</Note>
          ) : !nbPhotos || nbPhotos < 3 ? (
            <Note icone={Sparkles}>Il faut au moins 3 photos publiées ce mois-ci.</Note>
          ) : (
            <BoutonComposer idFamille={active.id} mois={mois} nomDuMois={nomDuMois} restantes={restantes} />
          )}
        </section>
      )}

      {choix && gazette && <ChoixTheme idGazette={gazette.id} liens={choix.liens} criteres={choix.criteres} />}

      {gazette && !choix && (gazette.statut === "en_cours" || gazette.statut === "erreur") && (
        <Progression
          key={`${gazette.id}-${gazette.compositions}`}
          idGazette={gazette.id}
          etape={etape ?? "histoire"}
          statut={gazette.statut}
          erreur={gazette.erreur}
        />
      )}

      {gazette?.statut === "a_relire" && (
        <section className="flex flex-col gap-3 rounded-[24px] bg-carte p-5">
          <h2 className="font-titre text-[22px] leading-tight font-semibold">À relire</h2>
          <p className="text-[15px] leading-relaxed text-doux">
            Relis chaque page. Tu peux corriger le titre ou la citation, ou refaire une page, puis valider le numéro.
          </p>
          {!!stockees?.secours?.length && (
            <Note icone={Sparkles}>
              {stockees.secours.length > 1 ? `Les pages ${stockees.secours.join(", ")} ont` : `La page ${stockees.secours[0]} a`} une
              mise en page simple : la première version avait un défaut d’impression.
            </Note>
          )}
          <BoutonValider idGazette={gazette.id} nomDuMois={nomDuMois} />
          {autorisee && <BoutonComposer idFamille={active.id} mois={mois} nomDuMois={nomDuMois} restantes={restantes} recomposer />}
          <p className="text-center text-[12px] text-doux">
            {restantes} composition{restantes > 1 ? "s" : ""} restante{restantes > 1 ? "s" : ""} ce mois-ci
          </p>
        </section>
      )}

      {gazette?.statut === "valide" && (
        <p className="flex items-center gap-2 text-[15px] text-doux">
          <CircleCheck aria-hidden className="size-5 text-sauge" />
          Numéro validé
          {gazette.valide_le && ` le ${new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" }).format(new Date(gazette.valide_le))}`}
        </p>
      )}

      {fichiers && <FichiersNumero {...fichiers} titre={`P’tit News · ${nomDuMois}`} />}

      {pages.length > 0 && gazette && (
        <ApercuPages
          idGazette={gazette.id}
          pages={pages}
          modifiable={compositeur && gazette.statut === "a_relire"}
          refaitesRestantes={REFAITES_MAX - (stockees?.refaites ?? 0)}
        />
      )}

      {/* Numéros précédents : les numéros validés de la famille */}
      {(valides ?? []).filter((v) => v.issue_month.slice(0, 7) !== mois).length > 0 && (
        <section aria-labelledby="titre-precedents" className="flex flex-col gap-3">
          <h2 id="titre-precedents" className="font-titre text-[22px] leading-tight font-semibold">
            Numéros précédents
          </h2>
          <ul className="rounded-[20px] bg-carte px-4 py-1">
            {(valides ?? [])
              .filter((v) => v.issue_month.slice(0, 7) !== mois)
              .map((v) => {
                const m = v.issue_month.slice(0, 7);
                return (
                  <li key={v.id} className="border-b border-ligne last:border-b-0">
                    <Link
                      href={`/gazette?${new URLSearchParams({ ...(autre ? { famille: autre.id } : {}), ...(m === courant ? {} : { mois: m }) })}`.replace(/\?$/, "")}
                      className="flex items-baseline justify-between py-3.5"
                    >
                      <span className="font-semibold first-letter:uppercase">{nomMois(m)}</span>
                      <span className="font-titre text-terracotta italic">n°{ecart(premier, m) + 1}</span>
                    </Link>
                  </li>
                );
              })}
          </ul>
        </section>
      )}
    </>
  );
}

function Squelette() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <div className="h-[72px] w-2/3 animate-pulse rounded-2xl bg-ligne/60" />
      <div className="h-[220px] animate-pulse rounded-[24px] bg-ligne/60" />
      <div className="aspect-[216/303] animate-pulse rounded-[6px] bg-ligne/60" />
    </div>
  );
}
