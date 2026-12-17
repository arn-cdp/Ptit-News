import Image from "next/image";
import { FormulaireConnexion } from "./FormulaireConnexion";

export const metadata = { title: "Connexion – P'tit News" };

export default function ConnexionPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-6 pb-6 pt-6">
      <Image
        src="/connexion-collage.png"
        alt=""
        width={212}
        height={205}
        priority
        className="h-auto w-[212px]"
      />

      <h1 className="font-titre text-[56px] leading-none font-semibold tracking-[-0.02em]">
        P'tit News
      </h1>
      <p className="text-[17px] text-doux">Le petit journal de la famille.</p>

      <FormulaireConnexion />
    </main>
  );
}