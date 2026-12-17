export function TitreEcran({ titre, sousTitre }: { titre: string; sousTitre: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="font-titre text-[34px] leading-tight font-semibold">{titre}</h1>
      <p className="leading-relaxed text-doux">{sousTitre}</p>
    </div>
  );
}