import Image from "next/image";
import { FormulaireConnexion } from "./FormulaireConnexion";

export const metadata = { title: "Connexion – P'tit News" };

export default function ConnexionPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-6 pb-6 pt-6">
      {/* Collage de souvenirs (photos seules, recadrées depuis la maquette) */}
      <Image
        src="/connexion-collage.png"
        alt=""
        width={460}
        height={432}
        priority
        className="h-auto w-[212px]"
      />

      {/* Logo : la maison et le nom, dessinés en SVG */}
      <h1>
        <Image
          src="/logo/ptitnews-logo-horizontal.svg"
          alt="P’tit News"
          width={913}
          height={256}
          priority
          className="h-auto w-[250px]"
        />
      </h1>
      <p className="text-[17px] text-doux">Le petit journal de la famille.</p>

      <FormulaireConnexion />
    </main>
  );
}