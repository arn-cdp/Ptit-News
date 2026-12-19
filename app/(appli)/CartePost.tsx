import { Avatar } from "@/components/ui/Avatar";
import { dateRelative } from "@/lib/mois";
import { PhotoPost } from "./PhotoPost";
import { MenuPost } from "./MenuPost";

// Un post du mur : auteur, date, grande photo, légende (issue #48)
export function CartePost({
  idPost,
  idAuteur,
  prenom,
  urlAvatar,
  urlPhoto,
  legende,
  date,
  maintenant,
  estAuteur,
  peutSupprimer,
}: {
  idPost: string;
  idAuteur: string;
  prenom: string;
  urlAvatar?: string | null;
  urlPhoto: string | null;
  legende: string;
  date: string;
  maintenant: Date;
  estAuteur: boolean;
  peutSupprimer: boolean;
}) {
  return (
    <article className="flex flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <Avatar id={idAuteur} prenom={prenom} url={urlAvatar} />
        <div className="flex flex-1 flex-col">
          <span className="text-[15px] font-semibold">{prenom}</span>
          <time dateTime={date} className="text-xs text-doux">
            {dateRelative(date, maintenant)}
          </time>
        </div>
        {(estAuteur || peutSupprimer) && (
          <MenuPost
            idPost={idPost}
            legende={legende}
            prenom={prenom}
            estAuteur={estAuteur}
            peutSupprimer={peutSupprimer}
          />
        )}
      </div>

      <PhotoPost url={urlPhoto} alt={`Photo publiée par ${prenom}`} />

      <p className="text-[15px] leading-[1.4] break-words whitespace-pre-line">{legende}</p>
    </article>
  );
}
