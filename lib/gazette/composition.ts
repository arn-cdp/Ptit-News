import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/database.types";
import { BUCKET_PHOTOS } from "@/lib/photos";
import { ecart, moisDe } from "@/lib/mois";
import { BUCKET_GAZETTES, dateGazette, dossierGazette, lirePostsDuMois } from "./donnees.ts";
import { analyserMois } from "./etape-analyse.ts";
import { PHOTOS_MIN, planDuNumero, themeChoisi, type Analyse, type Choix } from "./theme.ts";
import { paletteDuNumero, type Couleur } from "./couleurs.ts";
import { detourer } from "./detourage.ts";
import { composerGroupe, composerStyle, dossier, groupes, type EntreePages, type PageEcrite } from "./etape-pages.ts";
import { corrigerGroupe, relireNumero, type PageRendue } from "./etape-relecture.ts";
import { documentDu, rendreEtControler } from "./rendu.ts";
import { fabriquerPdf } from "./pdf.ts";
import { pageDeSecours } from "./secours.ts";
import { estBloquant, type Defaut } from "./controles.ts";
import { ErreurIA } from "./ia.ts";
import type { FournirRessource } from "./moteur.ts";
import type { Histoire } from "./histoire.ts";
import type { Textes } from "./textes.ts";
import { ETAPES, estCompositeur, etapeDe, familleAutorisee, pagesDe, type CleEtape, type PagesStockees } from "./etapes.ts";

// La composition d'un numéro, étape par étape (L4-11, choix C10) : chaque appel fait UNE étape
// en moins de 300 s et renvoie ce qu'il faut enregistrer. L'écran enchaîne les appels ; après
// une erreur ou une fermeture de l'appli, on reprend à l'étape enregistrée.
// Toujours avec le client Supabase de la personne connectée : la RLS s'applique.

export type Gazette = Database["public"]["Tables"]["gazettes"]["Row"];
type Modification = Database["public"]["Tables"]["gazettes"]["Update"];

// Ce qui est enregistré dans chaque colonne JSON
export type Source = { id: string; idPost: string; chemin: string };
// La colonne « histoire » : l'analyse du mois, puis le thème choisi et le plan des pages
export type HistoireStockee = { numero: number; sources: Source[]; analyse: Analyse; choix?: Choix; plan?: Histoire };
type OutilsStockes = { palette: Couleur[]; detourees: { id: string; chemin: string }[] };

export { ETAPES, estCompositeur, etapeDe, familleAutorisee, pagesDe, type CleEtape, type PagesStockees };

export const REFAITES_MAX = 10; // « Refaire cette page » par composition, pour la dépense (C14)

// Une erreur dont le message peut être montré tel quel (jamais de contenu de la famille)
export class ErreurComposition extends Error {}




// Un message clair pour l'écran, quelle que soit l'erreur
export function messageErreur(erreur: unknown, etape: string) {
  if (erreur instanceof ErreurComposition || erreur instanceof ErreurIA) return erreur.message;
  const libelle = ETAPES.find((e) => e.cle === etape)?.libelle ?? "Cette étape";
  return `${libelle} : l’étape a échoué. Tu peux la reprendre.`;
}

type Client = SupabaseClient<Database>;
const json = (valeur: unknown) => valeur as Json;
const moisDu = (g: Gazette) => g.issue_month.slice(0, 7);

async function telecharger(supabase: Client, bucket: string, chemin: string) {
  const { data, error } = await supabase.storage.from(bucket).download(chemin);
  if (error || !data) throw new ErreurComposition("Un fichier du numéro n’a pas pu être lu. Reprends l’étape.");
  return new Uint8Array(await data.arrayBuffer());
}

async function deposer(supabase: Client, chemin: string, octets: Uint8Array, type: string) {
  const { error } = await supabase.storage.from(BUCKET_GAZETTES).upload(chemin, octets, { contentType: type, upsert: true });
  if (error) throw new ErreurComposition("Un fichier du numéro n’a pas pu être enregistré. Reprends l’étape.");
}

// Les textes du numéro, relus dans la base à chaque étape : une légende corrigée par son
// auteur pendant la composition sera imprimée dans sa dernière version.
async function lireTextes(supabase: Client, sources: Source[]): Promise<Textes> {
  const { data, error } = await supabase
    .from("posts")
    .select("id, caption, created_at, profiles(first_name)")
    .in("id", sources.map((s) => s.idPost));
  if (error) throw new ErreurComposition("Les légendes du mois n’ont pas pu être lues.");
  const parId = new Map((data ?? []).map((p) => [p.id, p]));
  const textes: Textes = {};
  for (const s of sources) {
    const post = parId.get(s.idPost);
    if (!post) throw new ErreurComposition("Une photo du mois a été supprimée pendant la composition. Recompose le numéro.");
    textes[s.id] = { legende: post.caption, prenom: post.profiles?.first_name ?? "", date: dateGazette(post.created_at) };
  }
  return textes;
}

async function lirePhotos(supabase: Client, sources: Source[]) {
  return Promise.all(
    sources.map(async (s) => {
      const octets = await telecharger(supabase, BUCKET_PHOTOS, s.chemin);
      const { width = 0, height = 0 } = await sharp(octets).metadata();
      return { id: s.id, octets, largeur: width, hauteur: height };
    })
  );
}

// Tout ce qu'il faut pour écrire, relire et rendre les pages
async function matiere(supabase: Client, g: Gazette) {
  const stockee = g.histoire as unknown as HistoireStockee;
  const histoire = stockee.plan!;
  const outils = g.outils as unknown as OutilsStockes;
  const [textes, photos, detourees, exemple] = await Promise.all([
    lireTextes(supabase, stockee.sources),
    lirePhotos(supabase, stockee.sources),
    Promise.all(outils.detourees.map(async (d) => ({ id: d.id, octets: await telecharger(supabase, BUCKET_GAZETTES, d.chemin) }))),
    readFile(path.join(process.cwd(), "docs", "ref_gazette", "numero-exemple.html"), "utf-8"),
  ]);
  const entree: EntreePages = {
    mois: moisDu(g),
    numero: stockee.numero,
    histoire,
    palette: outils.palette,
    photos,
    detourees: detourees.map((d) => d.id),
    exemple,
  };
  const parGenre = {
    photo: new Map(photos.map((p) => [p.id, { octets: p.octets, type: "image/jpeg" }])),
    dessin: new Map<string, { octets: Uint8Array; type: string }>(),
    detoure: new Map(detourees.map((d) => [d.id, { octets: d.octets, type: "image/png" }])),
  };
  const fournir: FournirRessource = async (genre, id) => parGenre[genre].get(id) ?? null;
  const couleur = (role: Couleur["role"], defaut: string) => outils.palette.find((c) => c.role === role)?.hex ?? defaut;
  const couleurs = { fond: couleur("fond", "#FBF6EE"), texte: couleur("texte", "#1D1B18"), accent: couleur("accent", "#D9553B") };
  const plan = new Map(histoire.pages.map((p) => [p.numero, p]));
  const secours = (n: number) => pageDeSecours(plan.get(n)!, couleurs, histoire);
  const style = pagesDe(g).style!;
  const rendre = (pages: PageEcrite[]) => rendreEtControler({ style, pages, histoire, textes, fournir, secours });
  return { entree, textes, rendre, secours, histoire, detourees };
}

// Rend les pages, dépose leurs images (nouvelle version de l'aperçu) et efface l'ancienne
export async function deposerApercu(supabase: Client, g: Gazette, rendues: PageRendue[]) {
  const pages = pagesDe(g);
  const version = pages.version + 1;
  const dossierG = dossierGazette(g.family_id, moisDu(g));
  const images = await Promise.all(
    rendues.map(async (r) => {
      const chemin = `${dossierG}/apercu/v${version}/p${String(r.page.numero).padStart(2, "0")}.jpg`;
      await deposer(supabase, chemin, r.image, "image/jpeg");
      return chemin;
    })
  );
  if (pages.images?.length) await supabase.storage.from(BUCKET_GAZETTES).remove(pages.images);
  const defauts: Defaut[] = rendues.flatMap((r) => r.defauts);
  return { version, images, defauts };
}

// Fait UNE étape et renvoie ce qu'il faut enregistrer, avec son coût estimé
export async function faireEtape(supabase: Client, g: Gazette): Promise<{ modification: Modification; cout: number }> {
  const etape = etapeDe(g);
  const mois = moisDu(g);
  const dossierG = dossierGazette(g.family_id, mois);
  const pages = pagesDe(g);

  switch (etape) {
    case "histoire": {
      // Étape 1 : l'analyse du mois et les thèmes proposés. Le compositeur choisit ensuite.
      const [{ photos: posts, textes }, { data: famille }] = await Promise.all([
        lirePostsDuMois(supabase, g.family_id, mois),
        supabase.from("families").select("created_at").eq("id", g.family_id).single(),
      ]);
      if (posts.length < PHOTOS_MIN) throw new ErreurComposition(`Il faut au moins ${PHOTOS_MIN} photos publiées ce mois-ci.`);
      const sources: Source[] = posts.map((p) => ({ id: p.id, idPost: p.idPost, chemin: p.chemin }));
      const photos = await lirePhotos(supabase, sources);
      const numero = famille ? ecart(moisDe(famille.created_at), mois) + 1 : 1;
      const r = await analyserMois({ mois, numero, photos, textes });
      const stockee: HistoireStockee = { numero, sources, analyse: r.analyse };
      return { modification: { histoire: json(stockee) }, cout: r.usage.cout };
    }

    case "outils": {
      const histoire = (g.histoire as unknown as HistoireStockee).plan!;
      const sources = (g.histoire as unknown as HistoireStockee).sources;
      const principales = [histoire.photo_une, ...sources.map((s) => s.id).filter((id) => id !== histoire.photo_une)].slice(0, 6);
      const aLire = sources.filter((s) => principales.includes(s.id) || histoire.photos_a_detourer.includes(s.id));
      const photos = new Map((await lirePhotos(supabase, aLire)).map((p) => [p.id, p.octets]));
      const [palette, ...detours] = await Promise.all([
        paletteDuNumero(principales.map((id) => photos.get(id)!).filter(Boolean)),
        ...histoire.photos_a_detourer.map(async (id) => ({ id, ...(await detourer(id, photos.get(id)!)) })),
      ]);
      const detourees: OutilsStockes["detourees"] = [];
      for (const d of detours) {
        if (!d.detourage) continue; // un détourage raté : on s'en passe (C17)
        const chemin = `${dossierG}/detoure-${d.id}.png`;
        const png = await sharp(d.detourage.octets).resize(2400, 2400, { fit: "inside", withoutEnlargement: true }).png({ compressionLevel: 9 }).toBuffer();
        await deposer(supabase, chemin, png, "image/png");
        detourees.push({ id: d.id, chemin });
      }
      const outils: OutilsStockes = { palette, detourees };
      const debut: PagesStockees = { version: 0, refaites: 0 };
      return { modification: { outils: json(outils), etape: "pages", pages: json(debut) }, cout: 0.005 * detours.length };
    }

    case "style": {
      const { entree } = await matiere(supabase, g);
      const r = await composerStyle(entree);
      return { modification: { pages: json({ ...pages, style: r.style }) }, cout: r.usage.cout };
    }

    case "groupes": {
      const { entree } = await matiere(supabase, g);
      const commun = await dossier(entree);
      const [premier, ...autres] = groupes(entree.histoire.pages.length);
      // Le premier groupe seul (il remplit le cache de Claude), puis les autres ensemble
      const r1 = await composerGroupe(entree, pages.style!, premier, commun);
      const reste = await Promise.all(autres.map((n) => composerGroupe(entree, pages.style!, n, commun)));
      const ecrites = [...r1.pages, ...reste.flatMap((r) => r.pages)].sort((a, b) => a.numero - b.numero);
      const cout = r1.usage.cout + reste.reduce((s, r) => s + r.usage.cout, 0);
      return { modification: { pages: json({ ...pages, ecrites }), etape: "relecture" }, cout };
    }

    case "relecture": {
      const { entree, textes, rendre, secours } = await matiere(supabase, g);
      const r = await relireNumero({ entree, style: pages.style!, pages: pages.ecrites ?? [], textes, rendre, secours });
      const suite: PagesStockees = { ...pages, finales: r.pages, secours: r.pagesDeSecours, inventions: r.inventions.length };
      return { modification: { pages: json(suite) }, cout: r.cout };
    }

    case "apercu": {
      const { rendre } = await matiere(supabase, g);
      const rendues = await rendre(pages.finales ?? []);
      const a = await deposerApercu(supabase, g, rendues);
      const suite: PagesStockees = { ...pages, version: a.version, images: a.images };
      return {
        modification: { pages: json(suite), defauts: json(a.defauts), etape: "fini", statut: "a_relire" },
        cout: 0,
      };
    }

    case "choix":
      throw new ErreurComposition("Choisis d’abord le thème du numéro.");

    default:
      throw new ErreurComposition("Ce numéro est déjà composé.");
  }
}

// Le compositeur choisit le thème : le code construit le plan des pages, puis la composition continue
export function appliquerChoix(g: Gazette, choix: Choix): Modification {
  const stockee = g.histoire as unknown as HistoireStockee | null;
  if (!stockee?.analyse || etapeDe(g) !== "choix") throw new ErreurComposition("Le thème a déjà été choisi.");
  const theme = themeChoisi(stockee.analyse, choix);
  if (!theme) throw new ErreurComposition("Ce thème n’existe pas.");
  const plan = planDuNumero(stockee.analyse, theme, stockee.sources.map((s) => s.id));
  return { histoire: json({ ...stockee, choix, plan }), etape: "outils" };
}

// Le gestionnaire corrige un texte de la rédaction : on rend à nouveau le numéro.
// Si le texte ne tient plus à sa place (défaut bloquant), on refuse la correction.
export async function appliquerPages(supabase: Client, g: Gazette, finales: PageEcrite[], numero: number) {
  const { rendre } = await matiere(supabase, g);
  const rendues = await rendre(finales);
  const page = rendues.find((r) => r.page.numero === numero);
  if (page?.defauts.some(estBloquant)) return { ok: false as const, defauts: page.defauts };
  const a = await deposerApercu(supabase, g, rendues);
  const suite: PagesStockees = { ...pagesDe(g), finales, version: a.version, images: a.images };
  return { ok: true as const, modification: { pages: json(suite), defauts: json(a.defauts) } satisfies Modification };
}

// « Refaire cette page » avec une consigne libre du gestionnaire. Si la nouvelle version garde
// un défaut bloquant après une correction, on garde l'ancienne.
export async function refaireUnePage(supabase: Client, g: Gazette, numero: number, consigne: string) {
  const pages = pagesDe(g);
  const { entree, textes, rendre } = await matiere(supabase, g);
  const finales = pages.finales ?? [];
  const actuelles = await rendre(finales);
  const cible = actuelles.find((r) => r.page.numero === numero);
  if (!cible) throw new ErreurComposition("Cette page n’existe pas.");
  const commun = await dossier(entree);
  let cout = 0;

  const r1 = await corrigerGroupe(entree, pages.style!, [cible], 1, textes, commun, { numero, texte: consigne });
  cout += r1.usage.cout;
  const nouvelle = r1.pages.find((p) => p.numero === numero);
  if (!nouvelle) return { ok: false as const, cout, message: "L’IA n’a pas proposé de nouvelle page. Reformule ta demande." };
  let essai = finales.map((p) => (p.numero === numero ? nouvelle : p));
  let rendues = await rendre(essai);
  let rendue = rendues.find((r) => r.page.numero === numero)!;

  if (rendue.defauts.some(estBloquant)) {
    const r2 = await corrigerGroupe(entree, pages.style!, [rendue], 2, textes, commun);
    cout += r2.usage.cout;
    const corrigee = r2.pages.find((p) => p.numero === numero);
    if (corrigee) {
      essai = finales.map((p) => (p.numero === numero ? corrigee : p));
      rendues = await rendre(essai);
      rendue = rendues.find((r) => r.page.numero === numero)!;
    }
  }
  if (rendue.defauts.some(estBloquant)) {
    return { ok: false as const, cout, message: "La nouvelle version avait un défaut d’impression : l’ancienne page est gardée." };
  }
  const a = await deposerApercu(supabase, g, rendues);
  const suite: PagesStockees = { ...pages, finales: essai, version: a.version, images: a.images, refaites: pages.refaites + 1 };
  return { ok: true as const, cout, modification: { pages: json(suite), defauts: json(a.defauts) } satisfies Modification };
}

// Les deux PDF du numéro, déposés dans le stockage avant la validation (après, le numéro
// est figé et ses fichiers ne changent plus). Renvoie leurs chemins.
export async function deposerPdf(supabase: Client, g: Gazette) {
  const pages = pagesDe(g);
  if (!pages.style || !pages.finales?.length) throw new ErreurComposition("Ce numéro n’a pas encore de pages.");
  const { entree, textes, secours, histoire, detourees } = await matiere(supabase, g);
  const { document, inconnues } = documentDu(pages.style, pages.finales, histoire.pages.length, textes, secours);
  if (inconnues.length) throw new ErreurComposition("Une photo du numéro a été supprimée entre-temps : recompose le numéro.");
  const { imprimeur, ecran } = await fabriquerPdf({
    css: document.css,
    corps: document.corps,
    photos: entree.photos,
    detourees,
    une: histoire.photo_une,
  });
  const mois = moisDu(g);
  const dossierG = dossierGazette(g.family_id, mois);
  const chemins = { pdf_ecran: `${dossierG}/ptit-news-${mois}-ecran.pdf`, pdf_imprimeur: `${dossierG}/ptit-news-${mois}-imprimeur.pdf` };
  await Promise.all([
    deposer(supabase, chemins.pdf_ecran, ecran, "application/pdf"),
    deposer(supabase, chemins.pdf_imprimeur, imprimeur, "application/pdf"),
  ]);
  return { chemins, tailles: { ecran: ecran.byteLength, imprimeur: imprimeur.byteLength } };
}
