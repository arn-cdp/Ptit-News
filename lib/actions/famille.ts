"use server";

import { lireFamilleActive, memoriserFamilleActive } from "@/lib/famille-active";

export async function choisirFamille(idFamille: string) {
  const { familles } = await lireFamilleActive();

  // On ne mémorise qu'une famille dont la personne est membre
  if (!familles.some((f) => f.id === idFamille)) return;

  await memoriserFamilleActive(idFamille);
}