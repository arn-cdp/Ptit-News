"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";

export type JourBande = { jour: string; etiquette: string; url: string | null };

// Bande du mois (maquette Figma) : une vignette par jour qui a des photos,
// du plus ancien au plus récent, puis la tuile « ajouter ». Toucher un jour
// descend jusqu'à ses posts dans le fil.
export function BandeDuMois({ jours, ajouter }: { jours: JourBande[]; ajouter: boolean }) {
  const bande = useRef<HTMLDivElement>(null);

  // Les jours récents sont à droite : on montre la fin de la bande
  useEffect(() => {
    const el = bande.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  return (
    <nav aria-label="Jours du mois">
      <div
        ref={bande}
        className="-mx-6 flex gap-2 overflow-x-auto px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {jours.map(({ jour, etiquette, url }) => (
          <a
            key={jour}
            href={`#jour-${jour}`}
            className="relative h-32 w-24 shrink-0 overflow-hidden rounded-2xl bg-carte"
          >
            {url && (
              // URL signée et temporaire : pas de next/image (choix C11)
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
            )}
            <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-encre/65 via-encre/10 to-transparent" />
            <span className="absolute bottom-2 left-2.5 text-[15px] font-bold text-white">{etiquette}</span>
          </a>
        ))}

        {ajouter && (
          <Link
            href="/publier"
            aria-label="Publier une photo"
            className="flex h-32 w-24 shrink-0 items-center justify-center rounded-2xl border-[1.5px] border-terracotta bg-terracotta-clair text-terracotta"
          >
            <Plus aria-hidden className="size-[30px]" strokeWidth={3} />
          </Link>
        )}
      </div>
    </nav>
  );
}
