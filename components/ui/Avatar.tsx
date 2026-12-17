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

export function Avatar({ id, prenom }: { id: string; prenom: string }) {
  return (
    <span
      aria-hidden
      className={`flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${couleur(id)}`}
    >
      {initiales(prenom)}
    </span>
  );
}