import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Camera } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { lireFamilleActive } from "@/lib/famille-active";
import { urlsPhotos } from "@/lib/photos";
import { urlsAvatars } from "@/lib/avatars";
import { ecart, lireMois, moisCourant, moisDe, premierJour } from "@/lib/mois";
import { EnTeteNumero } from "./EnTeteNumero";
import { CartePost } from "./CartePost";

type Props = { searchParams: Promise<{ [cle: string]: string | string[] | undefined }> };

// Le mur : les posts de la famille active pour le mois affiché (issues #48 à #50)
export default function MurPage({ searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-6 pt-6 pb-6">
      <Suspense fallback={<SqueletteMur />}>
        <Mur searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Mur({ searchParams }: Props) {
  const { familles, active } = await lireFamilleActive();
  if (!active) redirect("/bienvenue");

  const supabase = await createClient();
  const [{ data: auth }, { data: famille }, parametres] = await Promise.all([
    supabase.auth.getClaims(),
    supabase.from("families").select("created_at").eq("id", active.id).single(),
    searchParams,
  ]);
  const uid = auth?.claims?.sub;

  // Le mois affiché : celui de l'URL s'il existe dans la vie de la famille, sinon le mois en cours
  const courant = moisCourant();
  const premier = famille ? moisDe(famille.created_at) : courant;
  const demande = lireMois(parametres.mois);
  const mois = demande && ecart(premier, demande) >= 0 && ecart(demande, courant) >= 0 ? demande : courant;

  // Une requête pour les posts et leurs auteurs, du plus récent au plus ancien
  const { data, error } = await supabase
    .from("posts")
    .select("id, caption, photo_path, created_at, author_id, profiles(first_name, avatar_path)")
    .eq("family_id", active.id)
    .eq("issue_month", premierJour(mois))
    .order("created_at", { ascending: false });
  const posts = data ?? [];

  // Une requête par espace de stockage pour les URL signées (photos, avatars)
  const [photos, avatars] = await Promise.all([
    urlsPhotos(supabase, posts.map((p) => p.photo_path)),
    urlsAvatars(supabase, posts.map((p) => p.profiles?.avatar_path)),
  ]);

  const maintenant = new Date();
  const estGestionnaire = active.role === "admin";

  return (
    <>
      <EnTeteNumero
        familles={familles}
        idActive={active.id}
        nomFamille={active.nom}
        mois={mois}
        premier={premier}
        courant={courant}
      />

      {error ? (
        <p role="alert" className="rounded-2xl bg-terracotta-clair p-3.5 text-[13px]">
          Les souvenirs n’ont pas pu être chargés. Vérifie ta connexion, puis recharge la page.
        </p>
      ) : posts.length === 0 ? (
        <MurVide moisEnCours={mois === courant} />
      ) : (
        <ul className="flex flex-col gap-6">
          {posts.map((post) => {
            const prenom = post.profiles?.first_name || "Sans prénom";
            const estAuteur = post.author_id === uid;
            return (
              <li key={post.id}>
                <CartePost
                  idPost={post.id}
                  idAuteur={post.author_id}
                  prenom={prenom}
                  urlAvatar={post.profiles?.avatar_path ? avatars.get(post.profiles.avatar_path) : null}
                  urlPhoto={photos.get(post.photo_path) ?? null}
                  legende={post.caption}
                  date={post.created_at}
                  maintenant={maintenant}
                  estAuteur={estAuteur}
                  peutSupprimer={estAuteur || estGestionnaire}
                />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

// Mur vide : on invite à publier (seulement pour le mois en cours)
function MurVide({ moisEnCours }: { moisEnCours: boolean }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl bg-carte px-6 py-10 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-terracotta-clair text-terracotta">
        <Camera aria-hidden className="size-8" />
      </span>
      {moisEnCours ? (
        <>
          <p className="text-[15px] font-semibold">Aucun post pour l’instant. Publie le premier&nbsp;!</p>
          <Link
            href="/publier"
            className="flex h-12 items-center justify-center rounded-[16px] bg-terracotta px-6 font-semibold text-white"
          >
            Publier une photo
          </Link>
        </>
      ) : (
        <p className="text-[15px] font-semibold">Aucun post ce mois-là.</p>
      )}
    </div>
  );
}

// Affiché pendant le chargement du mur
function SqueletteMur() {
  return (
    <div aria-busy="true" aria-label="Chargement" className="flex flex-col gap-5">
      <div className="h-5 w-1/3 animate-pulse rounded-lg bg-carte" />
      <div className="h-12 w-2/3 animate-pulse rounded-xl bg-carte" />
      <div className="h-6 w-1/2 animate-pulse rounded-lg bg-carte" />
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <div className="size-10 animate-pulse rounded-full bg-carte" />
            <div className="h-4 w-1/3 animate-pulse rounded-lg bg-carte" />
          </div>
          <div className="aspect-[4/5] animate-pulse rounded-3xl bg-carte" />
        </div>
      ))}
    </div>
  );
}
