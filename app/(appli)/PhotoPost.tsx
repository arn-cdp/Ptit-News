"use client";

import { useEffect, useRef, useState } from "react";
import { ImageOff } from "lucide-react";

// Photo d'un post. URL signée et temporaire : pas de next/image, chargement différé.
// Photo introuvable ou lien expiré : un cadre de remplacement (issue #50).
export function PhotoPost({ url, alt }: { url: string | null; alt: string }) {
  const [cassee, setCassee] = useState(false);
  const image = useRef<HTMLImageElement>(null);

  // L'erreur a pu arriver avant que la page soit interactive : on vérifie au montage
  useEffect(() => {
    const img = image.current;
    if (img && img.complete && img.naturalWidth === 0) setCassee(true);
  }, []);

  if (!url || cassee) {
    return (
      <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-3xl bg-carte px-6 text-center text-doux">
        <ImageOff aria-hidden className="size-8" />
        <span className="text-[13px]">Photo indisponible. Recharge la page pour réessayer.</span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={image}
      src={url}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setCassee(true)}
      className="min-h-[200px] w-full rounded-3xl bg-carte object-cover"
    />
  );
}
