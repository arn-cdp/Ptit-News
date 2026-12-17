import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { FormulaireInscription } from "./FormulaireInscription";

export const metadata = { title: "Créer un compte – P'tit News" };

export default function InscriptionPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pb-6 pt-4">
      <Link
        href="/connexion"
        aria-label="Retour à la connexion"
        className="flex size-10 items-center justify-center rounded-full border border-ligne bg-carte"
      >
        <ChevronLeft aria-hidden className="size-5" />
      </Link>

      <div className="flex flex-col gap-2">
        <h1 className="font-titre text-[34px] leading-tight font-semibold">Crée ton compte</h1>
        <p className="leading-relaxed text-doux">
          Pour publier tes souvenirs et suivre la gazette de ta famille.
        </p>
      </div>

      <FormulaireInscription />
    </main>
  );
}