"use client";

import { useFormStatus } from "react-dom";

// Bouton du formulaire : se grise pendant l'envoi, ou si desactive est vrai
export function BoutonPrincipal({
  children,
  enCours,
  desactive = false,
}: {
  children: React.ReactNode;
  enCours: string;
  desactive?: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending || desactive}
      className="h-14 w-full rounded-[18px] bg-terracotta text-base font-semibold text-white transition-opacity disabled:opacity-55"
    >
      {pending ? enCours : children}
    </button>
  );
}