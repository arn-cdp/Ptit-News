"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Newspaper, Plus, Users, CircleUser, type LucideIcon } from "lucide-react";

type Onglet = { href: string; label: string; icone: LucideIcon };

const ONGLETS_GAUCHE: Onglet[] = [{ href: "/", label: "Gazette", icone: Newspaper }];
const ONGLETS_DROITE: Onglet[] = [
  { href: "/famille", label: "Famille", icone: Users },
  { href: "/profil", label: "Profil", icone: CircleUser },
];

// « / » ne doit être actif que sur l'accueil, les autres aussi sur leurs sous-pages
function estActif(chemin: string, href: string) {
  return href === "/" ? chemin === "/" : chemin === href || chemin.startsWith(href + "/");
}

// Barre d'onglets fixée en bas des écrans de l'appli connectée
export function BarreOnglets() {
  const chemin = usePathname();

  const lien = ({ href, label, icone: Icone }: Onglet) => {
    const actif = estActif(chemin, href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={actif ? "page" : undefined}
        className={`flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-semibold ${
          actif ? "text-terracotta" : "text-nav-inactif"
        }`}
      >
        <Icone aria-hidden className="size-6" strokeWidth={actif ? 2.4 : 2} />
        {label}
      </Link>
    );
  };

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-ligne bg-carte pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex max-w-md items-center px-4">
        {ONGLETS_GAUCHE.map(lien)}

        {/* Bouton central : publier un souvenir */}
        <div className="flex flex-1 justify-center">
          <Link
            href="/publier"
            aria-label="Publier une photo"
            className="flex size-14 -translate-y-3 items-center justify-center rounded-full bg-terracotta text-white shadow-[0_6px_16px_rgba(217,85,59,0.35)]"
          >
            <Plus aria-hidden className="size-7" strokeWidth={2.6} />
          </Link>
        </div>

        {ONGLETS_DROITE.map(lien)}
      </div>
    </nav>
  );
}
