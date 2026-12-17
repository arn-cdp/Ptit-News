import { Suspense } from "react";
import { Users, Check } from "lucide-react";
import { BoutonRetour } from "@/components/ui/BoutonRetour";
import { Pictogramme } from "@/components/ui/Pictogramme";
import { TitreEcran } from "@/components/ui/TitreEcran";
import { FormulaireRejoindre } from "../FormulaireRejoindre";

export const metadata = { title: "Invitation – P'tit News" };

export default function InvitationPage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pb-6 pt-4">
      <BoutonRetour href="/bienvenue" label="Retour" />
      <Pictogramme icone={Users} />
      <TitreEcran
        titre={"Tu es invité(e)\u00a0!"}
        sousTitre="Le code de la famille est déjà rempli : il ne reste qu'à la rejoindre."
      />
      <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-sauge px-3 py-1.5 text-xs font-semibold">
        <Check aria-hidden className="size-3.5" />
        Code rempli depuis ton lien d’invitation
      </p>
      <Suspense fallback={<div className="h-[88px] animate-pulse rounded-2xl bg-carte" />}>
        <FormulaireAvecCode params={params} />
      </Suspense>
    </main>
  );
}

// Lit le code dans l'adresse, puis réutilise le formulaire de l'issue 11
async function FormulaireAvecCode({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <FormulaireRejoindre codeInitial={code} />;
}