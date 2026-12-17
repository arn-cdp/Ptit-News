"use client";

import { useState, useTransition } from "react";
import { Camera } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BUCKET_AVATARS } from "@/lib/avatars";
import { Avatar } from "@/components/ui/Avatar";
import { enregistrerPhoto, retirerPhoto } from "./actions";

// Recadre au centre en carré, réduit à « taille » pixels et recompresse en JPEG.
// Le canvas ne garde que les pixels : les métadonnées (GPS…) disparaissent.
async function reduireImage(fichier: File, taille: number): Promise<Blob> {
  const image = await createImageBitmap(fichier);
  const cote = Math.min(image.width, image.height);
  const x = (image.width - cote) / 2;
  const y = (image.height - cote) / 2;

  const canvas = document.createElement("canvas");
  canvas.width = taille;
  canvas.height = taille;
  const contexte = canvas.getContext("2d");
  if (!contexte) throw new Error("Canvas indisponible");
  contexte.drawImage(image, x, y, cote, cote, 0, 0, taille, taille);
  image.close();

  return new Promise((resoudre, rejeter) =>
    canvas.toBlob((blob) => (blob ? resoudre(blob) : rejeter(new Error("Conversion impossible"))), "image/jpeg", 0.85)
  );
}

export function PhotoProfil({ uid, prenom, url }: { uid: string; prenom: string; url: string | null }) {
  const [apercu, setApercu] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  function choisir(e: React.ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0];
    e.target.value = ""; // permet de rechoisir la même photo ensuite
    if (!fichier) return;

    if (!fichier.type.startsWith("image/")) {
      setErreur("Choisis une image (JPG, PNG…).");
      return;
    }
    if (fichier.size > 15 * 1024 * 1024) {
      setErreur("Cette image est trop lourde (15 Mo maximum).");
      return;
    }

    demarrer(async () => {
      try {
        setErreur(null);
        const blob = await reduireImage(fichier, 512);
        setApercu(URL.createObjectURL(blob)); // affichage immédiat

        // Envoi direct du navigateur vers le stockage (règles du L1)
        const chemin = `${uid}/${Date.now()}.jpg`;
        const supabase = createClient();
        const { error } = await supabase.storage
          .from(BUCKET_AVATARS)
          .upload(chemin, blob, { contentType: "image/jpeg" });
        if (error) throw error;

        const resultat = await enregistrerPhoto(chemin);
        if (!resultat.ok) throw new Error("Enregistrement refusé");
      } catch {
        setApercu(null);
        setErreur("L'envoi de la photo n'a pas marché. Réessaie.");
      }
    });
  }

  function retirer() {
    demarrer(async () => {
      const resultat = await retirerPhoto();
      if (resultat.ok) setApercu(null);
      else setErreur("La photo n'a pas pu être retirée.");
    });
  }

  const photo = apercu ?? url;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-4">
        <label htmlFor="photo" className="relative cursor-pointer">
          <Avatar id={uid} prenom={prenom} url={photo} grand />
          <span className="absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full border-[3px] border-papier bg-terracotta text-white">
            <Camera aria-hidden className="size-4" />
          </span>
        </label>
        <div className="flex flex-col gap-1">
          <label htmlFor="photo" className="w-fit cursor-pointer text-[15px] font-semibold text-terracotta">
            {enCours ? "Envoi en cours…" : photo ? "Changer la photo" : "Ajouter une photo"}
          </label>
          <span className="text-xs text-doux">Recadrée et allégée avant l’envoi</span>
          {photo && !enCours && (
            <button type="button" onClick={retirer} className="w-fit text-xs font-semibold text-doux underline">
              Retirer la photo
            </button>
          )}
        </div>
      </div>

      <input
        id="photo"
        type="file"
        accept="image/*"
        onChange={choisir}
        disabled={enCours}
        className="sr-only"
      />

      {erreur && (
        <p role="alert" className="text-[13px] font-semibold text-terracotta">
          {erreur}
        </p>
      )}
    </div>
  );
}