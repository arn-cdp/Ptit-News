import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { Mail } from "lucide-react";
import { BoutonRenvoyer } from "./BoutonRenvoyer";

export const metadata = { title: "Vérifie tes e-mails – P'tit News" };

export default function VerifieTesEmailsPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pb-6 pt-16">
      <div className="flex size-[72px] items-center justify-center rounded-full bg-terracotta-clair">
        <Mail aria-hidden className="size-8 text-terracotta" />
      </div>

      <div className="flex flex-col gap-2">
        <h1 className="font-titre text-[34px] leading-tight font-semibold">Vérifie tes e-mails</h1>
        <p className="leading-relaxed text-doux">
          On vient d'envoyer un lien de confirmation à{" "}
          <Suspense fallback="ton adresse">
            <AdresseEmail />
          </Suspense>
          . Clique dessus pour activer ton compte.
        </p>
      </div>

      <BoutonRenvoyer />

      <p className="flex items-center gap-2.5 rounded-2xl bg-carte p-3.5 text-[13px] text-doux">
        <Mail aria-hidden className="size-[18px] shrink-0" />
        Pense à regarder dans les courriers indésirables.
      </p>

      <div className="flex-1" />

      <Link
        href="/inscription"
        className="flex h-14 items-center justify-center rounded-[18px] border-[1.5px] border-ligne bg-carte font-semibold"
      >
        Modifier mon adresse e-mail
      </Link>
    </main>
  );
}

// Lit l'adresse dans le cookie posé à l'inscription
async function AdresseEmail() {
  const email = (await cookies()).get("inscription_email")?.value;
  return <strong className="font-semibold text-encre">{email ?? "ton adresse"}</strong>;
}