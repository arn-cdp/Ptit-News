import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { KeyRound, Mail, House, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { lireFamilleActive } from "@/lib/famille-active";
import { urlsAvatars } from "@/lib/avatars";
import { ouvrirFamille } from "@/lib/actions/famille";
import { BoutonRetour } from "@/components/ui/BoutonRetour";
import { BoutonDeconnexion } from "@/components/BoutonDeconnexion";
import { PhotoProfil } from "./PhotoProfil";
import { FormulairePrenom } from "./FormulairePrenom";

export const metadata = { title: "Profil – P'tit News" };

export default function ProfilPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pb-6 pt-4">
      <BoutonRetour href="/" label="Retour à l'accueil" />
      <Suspense fallback={<Squelette />}>
        <ContenuProfil />
      </Suspense>
    </main>
  );
}

async function ContenuProfil() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/connexion");
  const email = data?.claims?.email as string | undefined;

  const [{ data: profil }, { familles }] = await Promise.all([
    supabase.from("profiles").select("first_name, avatar_path").eq("id", uid).single(),
    lireFamilleActive(),
  ]);

  const prenom = profil?.first_name ?? "";
  const urls = await urlsAvatars(supabase, [profil?.avatar_path]);
  const urlPhoto = profil?.avatar_path ? (urls.get(profil.avatar_path) ?? null) : null;

  const etiquette = "text-[11px] font-semibold uppercase tracking-[0.08em] text-doux";
  const ligne = "flex w-full items-center gap-3 border-b border-ligne py-3.5 text-left last:border-b-0";

  return (
    <>
      <header className="flex flex-col gap-1">
        <p className={etiquette}>Mon compte</p>
        <h1 className="font-titre text-[40px] leading-tight font-semibold">{prenom || "Mon profil"}</h1>
        {email && <p className="text-[15px] text-doux">{email}</p>}
      </header>

      <PhotoProfil uid={uid} prenom={prenom} url={urlPhoto} />

      <FormulairePrenom prenom={prenom} />

      <div className="rounded-[20px] bg-carte px-4 py-1">
        <Link href="/nouveau-mot-de-passe" className={ligne}>
          <KeyRound aria-hidden className="size-5 text-doux" />
          <span className="flex-1 text-[15px] font-semibold">Changer mon mot de passe</span>
          <ChevronRight aria-hidden className="size-[18px] text-doux" />
        </Link>
        <div className={ligne}>
          <Mail aria-hidden className="size-5 text-doux" />
          <span className="flex flex-1 flex-col">
            <span className="text-[15px] font-semibold">Adresse e-mail</span>
            <span className="text-xs text-doux">Modification bientôt disponible</span>
          </span>
        </div>
      </div>

      {familles.length > 0 && (
        <section aria-labelledby="titre-familles" className="flex flex-col gap-3">
          <h2 id="titre-familles" className={etiquette}>
            Mes familles
          </h2>
          <ul className="rounded-[20px] bg-carte px-4 py-1">
            {familles.map((f) => (
              <li key={f.id} className="border-b border-ligne last:border-b-0">
                <form action={ouvrirFamille.bind(null, f.id)}>
                  <button type="submit" className="flex w-full items-center gap-3 py-3.5 text-left">
                    <House aria-hidden className="size-5 text-doux" />
                    <span className="flex flex-1 flex-col">
                      <span className="text-[15px] font-semibold">{f.nom}</span>
                      <span className="text-xs text-doux">{f.role === "admin" ? "Gestionnaire" : "Membre"}</span>
                    </span>
                    <ChevronRight aria-hidden className="size-[18px] text-doux" />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <BoutonDeconnexion />
    </>
  );
}

function Squelette() {
  return (
    <div aria-busy="true" aria-label="Chargement" className="flex flex-col gap-5">
      <div className="h-16 w-2/3 animate-pulse rounded-xl bg-carte" />
      <div className="size-[88px] animate-pulse rounded-full bg-carte" />
      <div className="h-[150px] animate-pulse rounded-[20px] bg-carte" />
    </div>
  );
}