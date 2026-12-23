"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { lireMois, premierJour } from "@/lib/mois";
import {
  appliquerChoix,
  appliquerPages,
  deposerPdf,
  ErreurComposition,
  estCompositeur,
  etapeDe,
  faireEtape,
  familleAutorisee,
  messageErreur,
  pagesDe,
  refaireUnePage,
  REFAITES_MAX,
  type CleEtape,
} from "@/lib/gazette/composition";
import { ErreurRetouche, remplacerTexte } from "@/lib/gazette/retouche";
import { CRITERES, type Choix } from "@/lib/gazette/theme";

// Actions de l'écran La Gazette (L4-11). Seules les personnes de GAZETTE_IA_COMPOSITEURS
// composent, corrigent et valident. La base vérifie aussi ses droits (RLS) : il faut être
// gestionnaire de la famille pour voir un numéro en cours et le modifier.

export type Resultat = { ok: boolean; message?: string };
export type ResultatEtape = Resultat & { etape: CleEtape | "fini"; statut: string };

const CONSIGNE_MAX = 300;
const PAS_AUTORISEE = "La composition par l’IA n’est pas encore ouverte pour ta famille.";
const PAS_COMPOSITEUR = "Seul l’administrateur de P’tit News compose la gazette.";

// La personne connectée fait-elle partie des compositeurs ?
async function compositeur() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return estCompositeur(data?.claims?.sub);
}

const ERREURS_BASE: Record<string, string> = {
  PN012: "Les 5 compositions de ce mois sont utilisées.",
  PN013: "Ce numéro est validé : il ne change plus.",
  PN014: "Ce mois n’est pas dans la vie de la famille.",
  "42501": "Ton compte n’a pas le droit de composer pour cette famille.",
};

async function lireGazette(idGazette: string) {
  const supabase = await createClient();
  if (!(await compositeur())) return { supabase, gazette: null };
  const { data } = await supabase.from("gazettes").select("*").eq("id", idGazette).maybeSingle();
  return { supabase, gazette: data };
}

// « Composer le numéro » : réserve une composition (5 par mois au plus), puis l'écran enchaîne les étapes
// La base vérifie aussi le droit de composer (administrateur, ou gestionnaire de la famille)
export async function lancerComposition(idFamille: string, moisBrut: string): Promise<Resultat & { id?: string }> {
  const mois = lireMois(moisBrut);
  if (!mois || !/^[0-9a-f-]{36}$/i.test(idFamille)) return { ok: false, message: "Ce numéro est introuvable." };
  if (!(await compositeur())) return { ok: false, message: PAS_COMPOSITEUR };
  if (!familleAutorisee(idFamille)) return { ok: false, message: PAS_AUTORISEE };
  const active = { id: idFamille };

  const supabase = await createClient();
  const { count } = await supabase
    .from("posts")
    .select("id", { count: "exact", head: true })
    .eq("family_id", active.id)
    .eq("issue_month", premierJour(mois));
  if (!count || count < 3) return { ok: false, message: "Il faut au moins 3 photos publiées ce mois-ci." };

  const { error } = await supabase.rpc("reserver_composition", { p_family_id: active.id, p_mois: premierJour(mois) });
  if (error) return { ok: false, message: ERREURS_BASE[error.code] ?? "La composition n’a pas pu démarrer. Réessaie." };
  const { data } = await supabase
    .from("gazettes")
    .select("id")
    .eq("family_id", active.id)
    .eq("issue_month", premierJour(mois))
    .single();
  console.log("[gazette/composition] composition réservée");
  refresh();
  return { ok: true, id: data?.id };
}

// Fait l'étape suivante. Appelée en boucle par l'écran tant que le numéro est en cours.
export async function avancerComposition(idGazette: string): Promise<ResultatEtape> {
  const { supabase, gazette: g } = await lireGazette(idGazette);
  if (!g) return { ok: false, etape: "fini", statut: "erreur", message: "Ce numéro est introuvable." };
  if (g.statut !== "en_cours") return { ok: g.statut !== "erreur", etape: etapeDe(g), statut: g.statut, message: g.erreur ?? undefined };
  if (!familleAutorisee(g.family_id)) return { ok: false, etape: etapeDe(g), statut: g.statut, message: PAS_AUTORISEE };

  const etape = etapeDe(g);
  // L'analyse est faite : la composition attend le choix du thème
  if (etape === "choix") return { ok: true, etape, statut: g.statut };
  const debut = Date.now();
  try {
    const { modification, cout } = await faireEtape(supabase, g);
    // Enregistré seulement si personne n'a modifié le numéro entre-temps (autre fenêtre)
    const { data, error } = await supabase
      .from("gazettes")
      .update({ ...modification, erreur: null, cout_estime: Number(g.cout_estime) + cout })
      .eq("id", g.id)
      .eq("updated_at", g.updated_at)
      .select("etape, pages, statut, histoire")
      .maybeSingle();
    if (error) throw new Error("enregistrement");
    // Journal : étape, durée et coût seulement, jamais de contenu de la famille
    console.log(`[gazette/composition] ${etape} ${Date.now() - debut} ms, ≈ ${cout.toFixed(3)} $`);
    if (!data) return { ok: true, etape, statut: "en_cours", message: "Ce numéro est composé dans une autre fenêtre." };
    if (data.statut !== "en_cours" || etapeDe(data) === "choix") refresh();
    return { ok: true, etape: etapeDe(data), statut: data.statut };
  } catch (erreur) {
    const message = messageErreur(erreur, etape);
    console.log(`[gazette/composition] ${etape} en échec après ${Date.now() - debut} ms (${erreur instanceof Error ? erreur.name : "inconnue"})`);
    await supabase.from("gazettes").update({ statut: "erreur", erreur: message }).eq("id", g.id);
    return { ok: false, etape, statut: "erreur", message };
  }
}

// Le thème choisi : un des liens proposés, ou un des 4 critères. La composition continue ensuite.
export async function choisirTheme(idGazette: string, choix: Choix): Promise<Resultat> {
  const valide =
    (choix?.type === "lien" && Number.isInteger(choix.index) && choix.index >= 0 && choix.index < 3) ||
    (choix?.type === "critere" && CRITERES.some((c) => c.cle === choix.cle));
  if (!valide) return { ok: false, message: "Ce thème n’existe pas." };
  const { supabase, gazette: g } = await lireGazette(idGazette);
  if (!g || g.statut !== "en_cours") return { ok: false, message: "Ce numéro n’attend pas de choix de thème." };
  try {
    const modification = appliquerChoix(g, choix);
    const { data, error } = await supabase
      .from("gazettes")
      .update(modification)
      .eq("id", g.id)
      .eq("updated_at", g.updated_at)
      .select("id")
      .maybeSingle();
    if (error || !data) return { ok: false, message: "Le choix n’a pas été enregistré. Réessaie." };
    refresh();
    return { ok: true };
  } catch (erreur) {
    return { ok: false, message: messageErreur(erreur, "choix") };
  }
}

// Reprendre après une erreur : on repart de l'étape enregistrée
export async function reprendreComposition(idGazette: string): Promise<Resultat> {
  const { supabase, gazette: g } = await lireGazette(idGazette);
  if (!g || g.statut !== "erreur") return { ok: false, message: "Ce numéro n’est pas en erreur." };
  const { error } = await supabase.from("gazettes").update({ statut: "en_cours", erreur: null }).eq("id", g.id);
  return error ? { ok: false, message: "La reprise n’a pas marché. Réessaie." } : { ok: true };
}

// Corriger un texte de la rédaction (jamais une légende, un prénom ou une date)
export async function corrigerTexte(idGazette: string, numero: number, index: number, texte: string): Promise<Resultat> {
  const { supabase, gazette: g } = await lireGazette(idGazette);
  if (!g || g.statut !== "a_relire") return { ok: false, message: "Ce numéro ne peut plus être corrigé." };
  const finales = pagesDe(g).finales ?? [];
  const page = finales.find((p) => p.numero === numero);
  if (!page) return { ok: false, message: "Cette page n’existe pas." };
  try {
    const html = remplacerTexte(page.html, index, texte);
    const r = await appliquerPages(supabase, g, finales.map((p) => (p.numero === numero ? { ...p, html } : p)), numero);
    if (!r.ok) return { ok: false, message: "Ce texte ne tient pas à sa place : raccourcis-le." };
    const { error } = await supabase.from("gazettes").update(r.modification).eq("id", g.id).eq("updated_at", g.updated_at);
    if (error) return { ok: false, message: "La correction n’a pas été enregistrée. Réessaie." };
    refresh();
    return { ok: true };
  } catch (erreur) {
    if (erreur instanceof ErreurRetouche) return { ok: false, message: erreur.message };
    return { ok: false, message: messageErreur(erreur, "apercu") };
  }
}

// « Refaire cette page » avec une consigne libre
export async function refairePage(idGazette: string, numero: number, consigneBrute: string): Promise<Resultat> {
  const consigne = consigneBrute.replace(/\s+/g, " ").trim();
  if (consigne.length < 3 || consigne.length > CONSIGNE_MAX) {
    return { ok: false, message: `Ta demande doit faire entre 3 et ${CONSIGNE_MAX} caractères.` };
  }
  const { supabase, gazette: g } = await lireGazette(idGazette);
  if (!g || g.statut !== "a_relire") return { ok: false, message: "Ce numéro ne peut plus être modifié." };
  if (!familleAutorisee(g.family_id)) return { ok: false, message: PAS_AUTORISEE };
  if (pagesDe(g).refaites >= REFAITES_MAX) return { ok: false, message: `Les ${REFAITES_MAX} pages refaites de cette composition sont utilisées.` };

  const debut = Date.now();
  try {
    const r = await refaireUnePage(supabase, g, numero, consigne);
    console.log(`[gazette/composition] page refaite ${Date.now() - debut} ms, ≈ ${r.cout.toFixed(3)} $`);
    const cout = Number(g.cout_estime) + r.cout;
    if (!r.ok) {
      await supabase.from("gazettes").update({ cout_estime: cout }).eq("id", g.id);
      return { ok: false, message: r.message };
    }
    const { error } = await supabase
      .from("gazettes")
      .update({ ...r.modification, cout_estime: cout })
      .eq("id", g.id)
      .eq("updated_at", g.updated_at);
    if (error) return { ok: false, message: "La nouvelle page n’a pas été enregistrée. Réessaie." };
    refresh();
    return { ok: true };
  } catch (erreur) {
    return { ok: false, message: messageErreur(erreur, "apercu") };
  }
}

// Valider le numéro : fabrique les deux PDF, puis le numéro ne change plus et toute la famille peut le lire
export async function validerNumero(idGazette: string): Promise<Resultat> {
  const { supabase, gazette: g } = await lireGazette(idGazette);
  if (!g || g.statut !== "a_relire") return { ok: false, message: "Ce numéro n’est pas prêt à être validé." };
  const debut = Date.now();
  let pdf: Awaited<ReturnType<typeof deposerPdf>>;
  try {
    pdf = await deposerPdf(supabase, g);
  } catch (erreur) {
    console.log(`[gazette/pdf] échec après ${Date.now() - debut} ms (${erreur instanceof Error ? erreur.message : "inconnue"})`);
    return { ok: false, message: erreur instanceof ErreurComposition ? erreur.message : "Les PDF n’ont pas pu être fabriqués. Réessaie." };
  }
  const mo = (n: number) => (n / 1024 / 1024).toFixed(1);
  console.log(`[gazette/pdf] ${Date.now() - debut} ms, écran ${mo(pdf.tailles.ecran)} Mo, imprimeur ${mo(pdf.tailles.imprimeur)} Mo`);
  const { error } = await supabase
    .from("gazettes")
    .update({ ...pdf.chemins, statut: "valide" })
    .eq("id", g.id)
    .eq("updated_at", g.updated_at);
  if (error) return { ok: false, message: ERREURS_BASE[error.code] ?? "La validation n’a pas marché. Réessaie." };
  refresh();
  return { ok: true };
}
