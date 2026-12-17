import { Lock } from "lucide-react";
import { Pictogramme } from "@/components/ui/Pictogramme";
import { TitreEcran } from "@/components/ui/TitreEcran";
import { FormulaireNouveauMdp } from "./FormulaireNouveauMdp";

export const metadata = { title: "Nouveau mot de passe – P'tit News" };

export default function NouveauMotDePassePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pb-6 pt-16">
      <Pictogramme icone={Lock} />
      <TitreEcran
        titre="Nouveau mot de passe"
        sousTitre="Choisis-en un d'au moins 8 caractères. Tu resteras connecté(e) ensuite."
      />
      <FormulaireNouveauMdp />
    </main>
  );
}