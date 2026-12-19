// Carte « jauge du numéro » (maquette Figma) : nombre de souvenirs
// et temps restant avant le bouclage, à la fin du mois.
export function JaugeNumero({
  nbSouvenirs,
  joursRestants,
  part,
  enCours,
}: {
  nbSouvenirs: number;
  joursRestants: number;
  part: number; // part du mois écoulée, de 0 à 1
  enCours: boolean;
}) {
  const bouclage = !enCours
    ? "numéro bouclé"
    : joursRestants === 0
      ? "bouclage ce soir"
      : `bouclage dans ${joursRestants} j`;

  return (
    <div className="flex flex-col gap-2.5 rounded-[20px] bg-carte p-4 shadow-[0_4px_16px_rgba(51,38,26,0.05)]">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-sm font-semibold">
          {nbSouvenirs} {nbSouvenirs > 1 ? "souvenirs" : "souvenir"} dans ce numéro
        </p>
        <p className="shrink-0 text-xs font-medium whitespace-nowrap text-doux">{bouclage}</p>
      </div>
      <div aria-hidden className="h-2 overflow-hidden rounded-full bg-ligne">
        <div className="h-full rounded-full bg-moutarde" style={{ width: `${Math.round(part * 100)}%` }} />
      </div>
    </div>
  );
}
