import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";

type CarteChoixProps = {
  href: string;
  icone: LucideIcon;
  titre: string;
  sousTitre: string;
  enAvant?: boolean;   // bordure terracotta : le choix principal
  desactive?: boolean; // grisée et non cliquable
};

export function CarteChoix({
  href,
  icone: Icone,
  titre,
  sousTitre,
  enAvant = false,
  desactive = false,
}: CarteChoixProps) {
  const classes = `flex items-center gap-3 rounded-[20px] bg-carte p-4 ${
    enAvant && !desactive ? "border-[1.5px] border-terracotta" : "border border-ligne"
  }`;

  const contenu = (
    <>
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-full ${
          enAvant ? "bg-terracotta-clair text-terracotta" : "bg-papier text-encre"
        }`}
      >
        <Icone aria-hidden className="size-[22px]" />
      </span>
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-semibold">{titre}</span>
        <span className="text-[13px] text-doux">{sousTitre}</span>
      </span>
      {!desactive && <ChevronRight aria-hidden className="size-5 shrink-0 text-doux" />}
    </>
  );

  if (desactive) {
    return (
      <div aria-disabled="true" className={`${classes} opacity-45`}>
        {contenu}
      </div>
    );
  }
  return (
    <Link href={href} className={classes}>
      {contenu}
    </Link>
  );
}