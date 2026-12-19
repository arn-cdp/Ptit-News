import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Info, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { lireFamilleActive } from "@/lib/famille-active";
import { EnTeteFamille } from "@/components/EnTeteFamille";
import { Avatar } from "@/components/ui/Avatar";
import { Note } from "@/components/ui/Note";
import { CarteChoix } from "@/components/ui/CarteChoix";
import { CarteInvitation } from "./CarteInvitation";
import { MenuMembre } from "./MenuMembre"; // Issue 16
import { BoutonQuitter } from "./BoutonQuitter"; // Issue 16
import { urlsAvatars } from "@/lib/avatars";

export const metadata = { title: "Famille – P'tit News" };

export default function FamillePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pb-6 pt-6">
      <Suspense fallback={<Squelette />}>
        <ContenuFamille />
      </Suspense>
    </main>
  );
}

async function ContenuFamille() {
  const { familles, active } = await lireFamilleActive();
  if (!active) redirect("/bienvenue");

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  const estGestionnaire = active.role === "admin";

  // Membres + code d'invitation (pour les gestionnaires), en parallèle
  const [reponseMembres, reponseCode] = await Promise.all([
    supabase
      .from("family_members")
      .select("user_id, role, profiles(first_name, avatar_path)")
      .eq("family_id", active.id)
      .order("joined_at"),
    estGestionnaire
      ? supabase.from("families").select("invite_code").eq("id", active.id).single()
      : Promise.resolve(null),
  ]);

  const membres = reponseMembres.data ?? [];
  const code = reponseCode?.data?.invite_code;
    // Une URL temporaire par photo, en une seule requête
  const urls = await urlsAvatars(supabase, membres.map((m) => m.profiles?.avatar_path));

  // Issue 16 : les règles, pour griser les boutons et expliquer pourquoi
  const nbGestionnaires = membres.filter((m) => m.role === "admin").length;
  const raisonBlocage =
    membres.length === 1
      ? "Tu es le dernier membre : tu ne peux pas quitter la famille."
      : estGestionnaire && nbGestionnaires === 1
        ? "Le dernier gestionnaire doit d'abord nommer quelqu'un d'autre."
        : null;

  return (
    <>
      <div className="flex flex-col gap-1">
        <EnTeteFamille />
        <p className="text-[15px] text-doux">
          {membres.length} {membres.length > 1 ? "membres" : "membre"}
        </p>
      </div>

      {estGestionnaire && code ? (
        <CarteInvitation idFamille={active.id} nomFamille={active.nom} code={code} />
      ) : (
        <Note icone={Info}>Pour inviter un proche, demande le code à un gestionnaire de la famille.</Note>
      )}

      <section aria-labelledby="titre-membres" className="flex flex-col gap-3">
        <h2 id="titre-membres" className="text-[11px] font-semibold uppercase tracking-[0.08em] text-doux">
          Membres
        </h2>
        <ul className="rounded-[20px] bg-carte px-4 py-1">
          {membres.map((m) => {
            const prenom = m.profiles?.first_name || "Sans prénom";
            const gestionnaire = m.role === "admin";
            const estMoi = m.user_id === uid;
            return (
              <li key={m.user_id} className="flex items-center gap-3 border-b border-ligne py-3 last:border-b-0">
                <Avatar
                    id={m.user_id}
                    prenom={prenom}
                    url={m.profiles?.avatar_path ? urls.get(m.profiles.avatar_path) : null}
                />
                <div className="flex flex-col">
                  <span className="text-[15px] font-semibold">{prenom}</span>
                  <span className={`text-xs ${gestionnaire ? "font-semibold text-terracotta" : "text-doux"}`}>
                    {gestionnaire ? "Gestionnaire" : "Membre"}
                    {estMoi && " · toi"}
                  </span>
                </div>
                {/* Issue 16 : actions pour les gestionnaires, sur les autres membres */}
                {estGestionnaire && !estMoi && (
                  <MenuMembre
                    idFamille={active.id}
                    idMembre={m.user_id}
                    prenom={prenom}
                    role={m.role}
                    peutNommer={nbGestionnaires < 2}
                  />
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Recette L2 : seul chemin vers une 2e famille (rejoindre ou créer) */}
      {familles.length < 2 && (
        <CarteChoix
          href="/bienvenue"
          icone={Plus}
          titre="Ajouter une autre famille"
          sousTitre="Rejoindre ou créer une 2e famille (2 au maximum)"
        />
      )}

      {/* Issue 16 : quitter la famille */}
      <BoutonQuitter idFamille={active.id} nomFamille={active.nom} bloque={raisonBlocage} />

      {/* Provisoire, en attendant la barre d'onglets */}
      <Link href="/" className="text-center text-sm font-semibold text-terracotta">
        Retour à l’accueil
      </Link>
    </>
  );
}

function Squelette() {
  return (
    <div aria-busy="true" aria-label="Chargement" className="flex flex-col gap-5">
      <div className="h-14 w-1/2 animate-pulse rounded-xl bg-carte" />
      <div className="h-[172px] animate-pulse rounded-3xl bg-carte" />
      <div className="h-[200px] animate-pulse rounded-[20px] bg-carte" />
    </div>
  );
}