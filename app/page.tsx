import { BoutonDeconnexion } from "@/components/BoutonDeconnexion";
import { Suspense } from "react";
import { EnTeteFamille } from "@/components/EnTeteFamille";
import Link from "next/link";

<Link href="/famille" className="font-semibold text-terracotta">
  Voir la famille →
</Link>

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-amber-50 p-8 text-center">
      <Suspense fallback={<div className="h-[60px] animate-pulse rounded-xl bg-carte" />}>
        <EnTeteFamille />
      </Suspense>
      <h1 className="text-5xl font-bold text-stone-800">P'tit News</h1>
      <p className="text-lg text-stone-600">
        La gazette de la famille arrive bientôt 📰
      </p>
      <BoutonDeconnexion />
    </main>
  );
}