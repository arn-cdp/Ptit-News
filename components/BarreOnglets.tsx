"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, House, Plus, Users, User, type LucideIcon } from "lucide-react";

type Onglet = { href: string; label: string; icone: LucideIcon };

// 5 onglets (choix C16) : Accueil · Famille · ＋ · Gazette · Profil
const ONGLETS_GAUCHE: Onglet[] = [
  { href: "/", label: "Accueil", icone: House },
  { href: "/famille", label: "Famille", icone: Users },
];
const ONGLETS_DROITE: Onglet[] = [
  { href: "/gazette", label: "Gazette", icone: BookOpen },
  { href: "/profil", label: "Profil", icone: User },
];

// « / » ne doit être actif que sur l'accueil, les autres aussi sur leurs sous-pages
function estActif(chemin: string, href: string) {
  return href === "/" ? chemin === "/" : chemin === href || chemin.startsWith(href + "/");
}

// Barre d'onglets flottante, noire, en bas des écrans de l'appli connectée (maquette Figma)
export function BarreOnglets() {
  const chemin = usePathname();

  const lien = ({ href, label, icone: Icone }: Onglet) => {
    const actif = estActif(chemin, href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={actif ? "page" : undefined}
        className={`flex min-w-11 flex-col items-center gap-[3px] text-[10px] ${
          actif ? "font-semibold text-papier" : "font-medium text-nav-inactif"
        }`}
      >
        <Icone aria-hidden className="size-[22px]" strokeWidth={actif ? 2.2 : 1.85} />
        {label}
      </Link>
    );
  };

  return (
    <>
      {/* Fondu pour que le contenu passe doucement sous la barre */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-[140px] bg-gradient-to-t from-papier via-papier/80 to-transparent"
      />
      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-6 bottom-[max(26px,env(safe-area-inset-bottom))] z-20 mx-auto max-w-[400px]"
      >
        <div className="flex h-[68px] items-center justify-between rounded-[34px] bg-encre px-4 shadow-[0_10px_28px_rgba(0,0,0,0.18)]">
          {ONGLETS_GAUCHE.map(lien)}

          {/* Bouton central : publier un souvenir */}
          <Link
            href="/publier"
            aria-label="Publier une photo"
            className="flex size-[52px] items-center justify-center rounded-full bg-terracotta text-white"
          >
            <Plus aria-hidden className="size-[26px]" strokeWidth={2.7} />
          </Link>

          {ONGLETS_DROITE.map(lien)}
        </div>
      </nav>
    </>
  );
}
