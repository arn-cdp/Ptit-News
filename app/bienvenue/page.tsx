import { BoutonDeconnexion } from "@/components/BoutonDeconnexion";

export default function BienvenuePage() {
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-semibold">Bienvenue</h1>
      <p className="mt-3">Écran à venir (issue 10) : rejoindre ou créer une famille.</p>
      <BoutonDeconnexion />
    </main>
  );
}