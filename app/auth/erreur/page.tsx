import Link from "next/link";

export default function AuthErreurPage() {
  return (
    <main className="mx-auto max-w-md p-6 text-center">
      <h1 className="text-2xl font-semibold">Lien invalide ou expiré</h1>
      <p className="mt-3">
        Ce lien a déjà été utilisé ou n'est plus valable. Recommence depuis la page
        de connexion pour en recevoir un nouveau.
      </p>
      <Link href="/" className="mt-6 inline-block underline">
        Retour à l'accueil
      </Link>
    </main>
  );
}