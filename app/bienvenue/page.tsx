import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Users, Plus, Info } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { TitreEcran } from "@/components/ui/TitreEcran";
import { BoutonRetour } from "@/components/ui/BoutonRetour";
import { CarteChoix } from "@/components/ui/CarteChoix";
import { Note } from "@/components/ui/Note";
import { BoutonDeconnexion } from "@/components/BoutonDeconnexion";

export const metadata = { title: "Bienvenue – P'tit News" };

export default function BienvenuePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pb-6 pt-16">
      <Suspense fallback={<Squelette />}>
        <ContenuBienvenue />
      </Suspense>
    </main>
  );
}

async function ContenuBienvenue() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/connexion");

  // Trois lectures en parallèle (chacune respecte la RLS)
  const [profil, adhesions, creations] = await Promise.all([
    supabase.from("profiles").select("first_name").eq("id", uid).single(),
    supabase.from("family_members").select("family_id", { count: "exact", head: true }).eq("user_id", uid),
    supabase.from("families").select("id", { count: "exact", head: true }).eq("created_by", uid),
  ]);

  const prenom = profil.data?.first_name;
  const nbFamilles = adhesions.count ?? 0;
  const aDejaCree = (creations.count ?? 0) > 0;
  const complet = nbFamilles >= 2;

  // Invitation : code reçu à l'inscription (si la confirmation s'est faite
  // dans un autre navigateur, le cookie est perdu mais pas ce code)
  const meta = data?.claims?.user_metadata as Record<string, unknown> | undefined;
  const brut = meta?.invitation_code;
  const codeInvitation =
    nbFamilles === 0 && typeof brut === "string" && /^[A-Z0-9]{6}$/.test(brut) ? brut : null;

  const sousTitre =
    nbFamilles === 0
      ? "Pour commencer, rejoins ta famille ou crée la tienne."
      : complet
        ? "Tu fais déjà partie de 2 familles, le maximum."
        : "Tu peux rejoindre une deuxième famille avec son code.";

  return (
    <>
      {/* Déjà dans une famille : on vient de la page Famille, on peut y revenir */}
      {nbFamilles > 0 && <BoutonRetour href="/famille" label="Retour à la famille" />}

      <TitreEcran titre={prenom ? `Bonjour ${prenom}\u00a0!` : "Bonjour\u00a0!"} sousTitre={sousTitre} />

      {/* Invitation : la carte mène directement au code s'il est connu */}
      <CarteChoix
        href={codeInvitation ? `/rejoindre/${codeInvitation}` : "/rejoindre"}
        icone={Users}
        titre="Rejoindre une famille"
        sousTitre={
          codeInvitation ? "Ton code d'invitation est déjà prêt" : "Avec le code ou le lien reçu par message"
        }
        enAvant
        desactive={complet}
      />

      <div className="flex items-center gap-3 text-[13px] font-medium text-doux">
        <span className="h-px flex-1 bg-ligne" />
        ou
        <span className="h-px flex-1 bg-ligne" />
      </div>

      <CarteChoix
        href="/creer-famille"
        icone={Plus}
        titre="Créer une nouvelle famille"
        sousTitre={aDejaCree ? "Tu as déjà créé une famille" : "Tu en deviendras gestionnaire"}
        desactive={aDejaCree || complet}
      />

      <div className="flex-1" />

      <Note icone={Info}>Tu peux faire partie de 2 familles au maximum, et en créer une seule.</Note>

      {/* Provisoire : ira dans la page Profil (issue 17) */}
      <BoutonDeconnexion />
    </>
  );
}

// Affiché pendant le chargement des données
function Squelette() {
  return (
    <div aria-busy="true" aria-label="Chargement" className="flex flex-col gap-5">
      <div className="h-10 w-2/3 animate-pulse rounded-xl bg-carte" />
      <div className="h-5 w-full animate-pulse rounded-lg bg-carte" />
      <div className="h-[78px] animate-pulse rounded-[20px] bg-carte" />
      <div className="h-[78px] animate-pulse rounded-[20px] bg-carte" />
    </div>
  );
}