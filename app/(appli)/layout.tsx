import { BarreOnglets } from "@/components/BarreOnglets";

// Écrans de l'appli connectée : mur, famille, profil.
// Espace réservé en bas pour que la barre d’onglets flottante ne cache rien (encoche comprise).
export default function LayoutAppli({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="flex min-h-dvh flex-col pb-[calc(92px+max(26px,env(safe-area-inset-bottom)))]">{children}</div>
      <BarreOnglets />
    </>
  );
}
