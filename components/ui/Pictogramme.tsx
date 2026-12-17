import type { LucideIcon } from "lucide-react";

const tons = {
  terracotta: "bg-terracotta-clair text-terracotta",
  sauge: "bg-sauge text-encre",
};

// Rond coloré avec une icône, en haut des écrans de compte
export function Pictogramme({
  icone: Icone,
  ton = "terracotta",
}: {
  icone: LucideIcon;
  ton?: keyof typeof tons;
}) {
  return (
    <div className={`flex size-[72px] shrink-0 items-center justify-center rounded-full ${tons[ton]}`}>
      <Icone aria-hidden className="size-8" />
    </div>
  );
}