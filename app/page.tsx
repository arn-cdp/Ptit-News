import { Suspense } from "react";
import Link from "next/link";
import { EnTeteFamille } from "@/components/EnTeteFamille";

// Page d'accueil provisoire : deviendra le mur au L3
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pb-6 pt-6">
      <Suspense fallback={<div className="h-[60px] animate-pulse rounded-xl bg-carte" />}>
        <EnTeteFamille />
      </Suspense>
      <p className="text-doux">La gazette de la famille arrive bientôt.</p>
      <nav className="flex flex-col gap-3">
        <Link href="/famille" className="font-semibold text-terracotta">
          Voir la famille →
        </Link>
        <Link href="/profil" className="font-semibold text-terracotta">
          Mon profil →
        </Link>
      </nav>
    </main>
  );
}
