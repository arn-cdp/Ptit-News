"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, CircleAlert, Camera, Images } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BUCKET_PHOTOS, cheminMiniature, cheminPhoto } from "@/lib/photos";
import { compresserPhoto, COTE_MINI, ErreurPhoto } from "@/lib/photos/compresser";
import { publierPost } from "./actions";

const LEGENDE_MAX = 300;
const POIDS_MAX = 10 * 1024 * 1024; // limite du bucket « photos »

// Photos envoyées dont la création du post n'est pas confirmée.
// Gardées dans le navigateur pour être nettoyées à la prochaine visite.
const CLE_EN_ATTENTE = "ptitnews:photos-en-attente";

function lireEnAttente(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CLE_EN_ATTENTE) ?? "[]");
  } catch {
    return [];
  }
}
function ecrireEnAttente(chemins: string[]) {
  localStorage.setItem(CLE_EN_ATTENTE, JSON.stringify(chemins));
}

// Supprime les photos restées seules (envoi coupé avant la création du post)
async function nettoyerPhotosOrphelines() {
  const chemins = lireEnAttente();
  if (chemins.length === 0) return;
  const supabase = createClient();
  const restants: string[] = [];

  for (const chemin of chemins) {
    // Si le post existe, la photo est utilisée : on la garde
    const { data, error } = await supabase.from("posts").select("id").eq("photo_path", chemin).maybeSingle();
    if (error) {
      restants.push(chemin); // hors ligne : on réessaiera
      continue;
    }
    if (!data) {
      const { error: erreurSuppression } = await supabase.storage
        .from(BUCKET_PHOTOS)
        .remove([chemin, cheminMiniature(chemin)]);
      if (erreurSuppression) restants.push(chemin);
    }
  }
  ecrireEnAttente(restants);
}

// Message clair selon l'erreur du stockage
function messageEnvoi(erreur: { message?: string; status?: number; statusCode?: string | number }) {
  const statut = Number(erreur.status ?? erreur.statusCode);
  const texte = (erreur.message ?? "").toLowerCase();
  if (!navigator.onLine || texte.includes("fetch") || texte.includes("network")) {
    return "Pas de connexion : vérifie ton réseau, puis réessaie.";
  }
  if (statut === 413 || texte.includes("size") || texte.includes("too large")) {
    return "Cette photo est trop lourde (10 Mo maximum).";
  }
  if (statut === 403 || texte.includes("row-level security") || texte.includes("unauthorized")) {
    return "Tu ne fais plus partie de cette famille.";
  }
  return "L’envoi de la photo n’a pas marché. Réessaie.";
}

export function FormulairePublier({ idFamille }: { idFamille: string }) {
  const router = useRouter();
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [legende, setLegende] = useState("");
  const [preparation, setPreparation] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const enCours = useRef(false); // empêche un double envoi, même très rapide

  // À l'ouverture : nettoyer les photos d'un envoi interrompu
  useEffect(() => {
    nettoyerPhotosOrphelines().catch(() => {});
  }, []);

  // Libère l'aperçu quand il change ou que l'écran se ferme
  useEffect(() => {
    return () => {
      if (apercu) URL.revokeObjectURL(apercu);
    };
  }, [apercu]);

  async function choisir(e: React.ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0];
    e.target.value = ""; // permet de rechoisir la même photo
    if (!fichier) return;

    setErreur(null);
    setPreparation(true);
    try {
      const blob = await compresserPhoto(fichier);
      setPhoto(blob);
      setApercu(URL.createObjectURL(blob));
    } catch (err) {
      setErreur(err instanceof ErreurPhoto ? err.message : "Cette photo n’a pas pu être lue. Essaie avec une autre.");
    } finally {
      setPreparation(false);
    }
  }

  async function publier(e: React.FormEvent) {
    e.preventDefault();
    if (!photo || !legende.trim() || enCours.current) return;
    if (photo.size > POIDS_MAX) {
      setErreur("Cette photo est trop lourde (10 Mo maximum).");
      return;
    }

    enCours.current = true;
    setEnvoi(true);
    setErreur(null);

    const idPost = crypto.randomUUID();
    const chemin = cheminPhoto(idFamille, idPost);
    const supabase = createClient();

    // 1. Envoi de la photo (noté d'abord, pour la nettoyer si tout s'arrête)
    ecrireEnAttente([...lireEnAttente(), chemin]);
    const { error } = await supabase.storage
      .from(BUCKET_PHOTOS)
      .upload(chemin, photo, { contentType: "image/jpeg", upsert: false });

    if (!error) {
      // Miniature pour le mur. Si elle échoue, le mur affiche la grande photo.
      const mini = await compresserPhoto(photo, COTE_MINI).catch(() => null);
      if (mini) {
        await supabase.storage
          .from(BUCKET_PHOTOS)
          .upload(cheminMiniature(chemin), mini, { contentType: "image/jpeg", upsert: false });
      }
    }

    if (error) {
      ecrireEnAttente(lireEnAttente().filter((c) => c !== chemin));
      setErreur(messageEnvoi(error));
      setEnvoi(false);
      enCours.current = false;
      return;
    }

    // 2. Création du post, puis retour au mur
    startTransition(async () => {
      try {
        const resultat = await publierPost({ idPost, idFamille, legende });
        if (resultat.ok) {
          ecrireEnAttente(lireEnAttente().filter((c) => c !== chemin));
          // Next.js garde cet écran en mémoire (Activity) : on le vide pour que
          // le prochain « + » ouvre un formulaire vierge
          router.push("/");
          setPhoto(null);
          setApercu(null);
          setLegende("");
          setErreur(null);
          setEnvoi(false);
          enCours.current = false;
          return;
        }
        // Refus : le serveur a déjà supprimé la photo
        ecrireEnAttente(lireEnAttente().filter((c) => c !== chemin));
        setErreur(resultat.message);
      } catch {
        // Réseau coupé : on tente de retirer la photo tout de suite,
        // sinon elle sera nettoyée à la prochaine visite
        await nettoyerPhotosOrphelines().catch(() => {});
        setErreur("Pas de connexion : vérifie ton réseau, puis réessaie.");
      }
      setEnvoi(false);
      enCours.current = false;
    });
  }

  const pret = !!photo && legende.trim().length > 0 && !preparation;

  return (
    <form onSubmit={publier} noValidate className="flex flex-1 flex-col gap-4">
      {/* Photo : cadre vide ou aperçu (toucher le cadre ouvre la galerie) */}
      <label
        htmlFor="photo-galerie"
        className={`relative flex cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl ${
          apercu ? "bg-carte" : "aspect-[4/3] border-[1.5px] border-dashed border-ligne bg-carte"
        } ${envoi ? "pointer-events-none" : ""}`}
      >
        {apercu ? (
          // Aperçu local de la photo compressée
          // eslint-disable-next-line @next/next/no-img-element
          <img src={apercu} alt="Aperçu de la photo choisie" className="max-h-[55dvh] w-full object-contain" />
        ) : (
          <>
            <span className="flex size-16 items-center justify-center rounded-full bg-terracotta-clair text-terracotta">
              <ImagePlus aria-hidden className="size-8" />
            </span>
            <span className="text-[15px] font-semibold">
              {preparation ? "Préparation de la photo…" : "Ajoute une photo"}
            </span>
            <span className="px-6 text-center text-[13px] text-doux">
              Prends-la maintenant ou choisis-la dans ta galerie
            </span>
          </>
        )}
      </label>

      {/* Deux sources : l'appareil photo (capture) ou la galerie */}
      <div className={`flex gap-2.5 ${envoi || preparation ? "pointer-events-none opacity-55" : ""}`}>
        <label
          htmlFor="photo-appareil"
          className="flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[16px] bg-terracotta text-sm font-semibold text-white"
        >
          <Camera aria-hidden className="size-[18px]" />
          {apercu ? "Reprendre" : "Prendre une photo"}
        </label>
        <label
          htmlFor="photo-galerie"
          className="flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[16px] border-[1.5px] border-ligne bg-carte text-sm font-semibold"
        >
          <Images aria-hidden className="size-[18px]" />
          {apercu ? "Changer" : "Galerie"}
        </label>
      </div>
      <input
        id="photo-appareil"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={choisir}
        disabled={envoi || preparation}
        className="sr-only"
      />
      <input
        id="photo-galerie"
        type="file"
        accept="image/*"
        onChange={choisir}
        disabled={envoi || preparation}
        className="sr-only"
      />

      {/* Légende */}
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <label htmlFor="legende" className="text-[13px] font-semibold">
            Légende
          </label>
          <span
            aria-live="polite"
            className={`text-xs ${legende.length >= LEGENDE_MAX ? "font-semibold text-terracotta" : "text-doux"}`}
          >
            {legende.length}/{LEGENDE_MAX}
          </span>
        </div>
        <textarea
          id="legende"
          name="legende"
          value={legende}
          onChange={(e) => setLegende(e.target.value.slice(0, LEGENDE_MAX))}
          maxLength={LEGENDE_MAX}
          rows={3}
          disabled={envoi}
          placeholder="Raconte ce moment en quelques mots…"
          className="w-full resize-none rounded-[18px] border-[1.5px] border-ligne bg-carte px-4 py-3 text-base leading-relaxed outline-none placeholder:text-doux focus:border-2 focus:border-terracotta"
        />
      </div>

      {erreur && (
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-terracotta-clair p-3.5 text-[13px]">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-terracotta" />
          {erreur}
        </p>
      )}

      <div className="flex-1" />
      <button
        type="submit"
        disabled={!pret || envoi}
        className="h-14 w-full rounded-[18px] bg-terracotta text-base font-semibold text-white transition-opacity disabled:opacity-55"
      >
        {envoi ? "Envoi…" : "Publier"}
      </button>
    </form>
  );
}
