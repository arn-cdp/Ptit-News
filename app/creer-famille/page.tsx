import { House } from "lucide-react";
import { BoutonRetour } from "@/components/ui/BoutonRetour";
import { Pictogramme } from "@/components/ui/Pictogramme";
import { TitreEcran } from "@/components/ui/TitreEcran";
import { FormulaireCreation } from "./FormulaireCreation";

export const metadata = { title: "Créer une famille – P'tit News" };

export default function CreerFamillePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pb-6 pt-4">
      <BoutonRetour href="/bienvenue" label="Retour" />
      <Pictogramme icone={House} />
      <TitreEcran titre="Créer une famille" sousTitre="Choisis un nom : il apparaîtra en haut de chaque gazette." />
      <FormulaireCreation />
    </main>
  );
}