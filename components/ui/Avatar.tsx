const COULEURS = ["bg-moutarde", "bg-sauge", "bg-terracotta-clair", "bg-ligne"];

// « Claire » → « CL », « Mamie Jeanne » → « MJ »
function initiales(prenom: string) {
  const mots = prenom.trim().split(/\s+/).filter(Boolean);
  if (mots.length === 0) return "?";
  if (mots.length === 1) return mots[0].slice(0, 2).toUpperCase();
  return (mots[0][0] + mots[1][0]).toUpperCase();
}

// Toujours la même couleur pour la même personne
function couleur(id: string) {
  let somme = 0;
  for (const caractere of id) somme += caractere.charCodeAt(0);
  return COULEURS[somme % COULEURS.length];
}

export function Avatar({
  id,
  prenom,
  url,
  grand = false,
}: {
  id: string;
  prenom: string;
  url?: string | null;
  grand?: boolean; // 88 px sur la page Profil, 40 px ailleurs
}) {
  const taille = grand ? "size-[88px] text-[28px]" : "size-10 text-sm";

  if (url) {
    return (
      // URL signée et temporaire : next/image n'apporterait rien ici
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="" className={`${taille} shrink-0 rounded-full object-cover`} />
    );
  }

  return (
    <span
      aria-hidden
      className={`flex ${taille} shrink-0 items-center justify-center rounded-full font-bold ${couleur(id)}`}
    >
      {initiales(prenom)}
    </span>
  );
}