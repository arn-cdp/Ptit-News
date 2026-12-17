import { Users } from "lucide-react";
import { BoutonRetour } from "@/components/ui/BoutonRetour";
import { Pictogramme } from "@/components/ui/Pictogramme";
import { TitreEcran } from "@/components/ui/TitreEcran";
import { FormulaireRejoindre } from "./FormulaireRejoindre";

export const metadata = { title: "Rejoindre une famille – P'tit News" };

export default function RejoindrePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pb-6 pt-4">
      <BoutonRetour href="/bienvenue" label="Retour" />
      <Pictogramme icone={Users} />
      <TitreEcran
        titre="Rejoindre une famille"
        sousTitre="Saisis le code reçu par message. Avec le lien d'invitation, il est déjà rempli."
      />
      <FormulaireRejoindre />
    </main>
  );
}