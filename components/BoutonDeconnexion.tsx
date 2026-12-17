import { LogOut } from "lucide-react";
import { seDeconnecter } from "@/lib/actions/auth";

export function BoutonDeconnexion() {
  return (
    <form action={seDeconnecter}>
      <button
        type="submit"
        className="flex h-14 w-full items-center justify-center gap-2 rounded-[18px] border-[1.5px] border-ligne bg-carte font-semibold"
      >
        <LogOut aria-hidden className="size-5" />
        Se déconnecter
      </button>
    </form>
  );
}