import { Suspense } from "react";
import { cookies } from "next/headers";
import { Users } from "lucide-react";
import { BoutonRetour } from "@/components/ui/BoutonRetour";
import { TitreEcran } from "@/components/ui/TitreEcran";
import { Note } from "@/components/ui/Note";
import { FormulaireInscription } from "./FormulaireInscription";

export const metadata = { title: "Créer un compte – P'tit News" };

export default function InscriptionPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pb-6 pt-4">
      <BoutonRetour href="/connexion" label="Retour à la connexion" />
      <TitreEcran titre="Crée ton compte" sousTitre="Pour publier tes souvenirs et suivre la gazette de ta famille." />
      <Suspense fallback={null}>
        <BandeauInvitation />
      </Suspense>
      <FormulaireInscription />
    </main>
  );
}

// Affiché seulement si la personne arrive par un lien d'invitation
async function BandeauInvitation() {
  const invitation = (await cookies()).get("invitation")?.value;
  if (!invitation) return null;
  return (
    <Note icone={Users}>
      Tu es invité(e) à rejoindre une famille. Crée ton compte, ou connecte-toi si tu en as déjà un : tu y
      arriveras directement ensuite.
    </Note>
  );
}