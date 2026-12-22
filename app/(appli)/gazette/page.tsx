import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { BookOpen, CircleCheck, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { lireFamilleActive } from "@/lib/famille-active";
import { ecart, lireMois, moisCourant, moisDe, nomMois, premierJour } from "@/lib/mois";
import { Note } from "@/components/ui/Note";
import { BUCKET_GAZETTES } from "@/lib/gazette/donnees";
import { etapeDe, familleAutorisee, pagesDe, REFAITES_MAX } from "@/lib/gazette/composition";
import { textesDeLaPage } from "@/lib/gazette/retouche";
import { EnTeteNumero } from "../EnTeteNumero";
import { Progression } from "./Progression";
import { BoutonComposer } from "./BoutonComposer";
import { BoutonValider } from "./BoutonValider";
import { ApercuPages, type PageApercu } from "./ApercuPages";

// Chaque étape de la composition est une Server Action de cette page : 300 s au plus (C10)
export const maxDuration = 300;

const COMPOSITIONS_MAX = 5;

type Props = { searchParams: Promise<{ [cle: string]: string | string[] | undefined }> };

// L'écran La Gazette (L4-11) : composer, suivre, relire et valider le numéro du mois.
// Un membre simple ne voit que les numéros validés (la RLS le garantit).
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
  const { familles, active } = await lireFamilleActive();
  if (!active) redirect("/bienvenue");
  const gestionnaire = active.role === "admin";

  const supabase = await createClient();
  const [{ data: famille }, parametres] = await Promise.all([
    supabase.from("families").select("created_at").eq("id", active.id).single(),
    searchParams,
  ]);
  const courant = moisCourant();
  const premier = famille ? moisDe(famille.created_at) : courant;
  const demande = lireMois(parametres.mois);
  const mois = demande && ecart(premier, demande) >= 0 && ecart(demande, courant) >= 0 ? demande : courant;
  const nomDuMois = nomMois(mois, false);

  const [{ data: gazette }, { data: valides }, { count: nbPhotos }] = await Promise.all([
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
  const restantes = COMPOSITIONS_MAX - (gazette?.compositions ?? 0);
  const autorisee = familleAutorisee(active.id);

  return (
    <>
      <EnTeteNumero
        familles={familles}
        idActive={active.id}
        nomFamille={active.nom}
        mois={mois}
        premier={premier}
        courant={courant}
        chemin="/gazette"
      />

      {/* Membre simple : seulement un numéro validé */}
      {!gestionnaire && !gazette && (
        <Note icone={BookOpen}>
          Le numéro de {nomDuMois} n’est pas encore prêt. Un gestionnaire de la famille le compose, puis le valide.
        </Note>
      )}

      {/* Gestionnaire : composer le numéro */}
      {gestionnaire && !gazette && (
        <section className="flex flex-col gap-4 rounded-[24px] bg-carte p-5">
          <h2 className="font-titre text-[22px] leading-tight font-semibold">Le numéro de {nomDuMois}</h2>
          <p className="text-[15px] leading-relaxed text-doux">
            {nbPhotos ? `${nbPhotos} photo${nbPhotos > 1 ? "s" : ""} publiée${nbPhotos > 1 ? "s" : ""} ce mois-ci. ` : ""}
            L’IA en fait un vrai magazine : une histoire, des dessins originaux et une mise en page unique.
          </p>
          {!autorisee ? (
            <Note icone={Sparkles}>La composition par l’IA n’est pas encore ouverte pour ta famille.</Note>
          ) : !nbPhotos ? (
            <Note icone={Sparkles}>Publiez d’abord quelques photos ce mois-ci.</Note>
          ) : (
            <BoutonComposer mois={mois} nomDuMois={nomDuMois} restantes={restantes} />
          )}
        </section>
      )}

      {gazette && (gazette.statut === "en_cours" || gazette.statut === "erreur") && (
        <Progression
          key={`${gazette.id}-${gazette.compositions}`}
          idGazette={gazette.id}
          etape={etapeDe(gazette)}
          statut={gazette.statut}
          erreur={gazette.erreur}
        />
      )}

      {gazette?.statut === "a_relire" && (
        <section className="flex flex-col gap-3 rounded-[24px] bg-carte p-5">
          <h2 className="font-titre text-[22px] leading-tight font-semibold">À relire</h2>
          <p className="text-[15px] leading-relaxed text-doux">
            Relis chaque page. Tu peux corriger un texte de la rédaction ou refaire une page, puis valider le numéro.
          </p>
          {!!stockees?.secours?.length && (
            <Note icone={Sparkles}>
              {stockees.secours.length > 1 ? `Les pages ${stockees.secours.join(", ")} ont` : `La page ${stockees.secours[0]} a`} une
              mise en page simple : la première version avait un défaut d’impression.
            </Note>
          )}
          <BoutonValider idGazette={gazette.id} nomDuMois={nomDuMois} />
          {autorisee && <BoutonComposer mois={mois} nomDuMois={nomDuMois} restantes={restantes} recomposer />}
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

      {pages.length > 0 && gazette && (
        <ApercuPages
          idGazette={gazette.id}
          pages={pages}
          modifiable={gestionnaire && gazette.statut === "a_relire"}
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
                    <Link href={m === courant ? "/gazette" : `/gazette?mois=${m}`} className="flex items-baseline justify-between py-3.5">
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
