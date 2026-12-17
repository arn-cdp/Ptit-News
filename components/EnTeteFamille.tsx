import { lireFamilleActive } from "@/lib/famille-active";
import { SelecteurFamille } from "./SelecteurFamille";

// En-tête des pages de l'appli : sélecteur + nom de la famille affichée
export async function EnTeteFamille() {
  const { familles, active } = await lireFamilleActive();
  if (!active) return null;

  return (
    <header className="flex flex-col gap-1">
      <SelecteurFamille familles={familles} idActive={active.id} />
      <h1 className="font-titre text-[40px] leading-tight font-semibold">{active.nom}</h1>
    </header>
  );
}