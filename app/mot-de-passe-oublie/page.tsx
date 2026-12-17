import { BoutonRetour } from "@/components/ui/BoutonRetour";
import { FormulaireOubli } from "./FormulaireOubli";

export const metadata = { title: "Mot de passe oublié – P'tit News" };

export default function MotDePasseOubliePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pb-6 pt-4">
      <BoutonRetour href="/connexion" label="Retour à la connexion" />
      <FormulaireOubli />
    </main>
  );
}