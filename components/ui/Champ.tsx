"use client";

import { useState } from "react";
import { Eye, EyeOff, CircleAlert, type LucideIcon } from "lucide-react";

type ChampProps = {
  label: string;
  name: string;
  type?: "text" | "email" | "password";
  icone: LucideIcon;
  placeholder?: string;
  autoComplete?: string;
  defaultValue?: string;
  erreur?: string;
};

// Champ de saisie : reproduit le composant Figma « Champ de saisie »
export function Champ({
  label,
  name,
  type = "text",
  icone: Icone,
  placeholder,
  autoComplete,
  defaultValue,
  erreur,
}: ChampProps) {
  const [visible, setVisible] = useState(false);
  const estMotDePasse = type === "password";
  const idErreur = `${name}-erreur`;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={name} className="text-[13px] font-semibold">
        {label}
      </label>

      <div
        className={`flex h-14 items-center gap-2.5 rounded-[18px] px-4 transition-colors ${
          erreur
            ? "border-2 border-terracotta bg-terracotta-clair"
            : "border-[1.5px] border-ligne bg-carte focus-within:border-2 focus-within:border-terracotta"
        }`}
      >
        <Icone aria-hidden className="size-5 shrink-0 text-doux" />
        <input
          id={name}
          name={name}
          type={estMotDePasse && visible ? "text" : type}
          placeholder={placeholder}
          autoComplete={autoComplete}
          defaultValue={defaultValue}
          aria-invalid={erreur ? true : undefined}
          aria-describedby={erreur ? idErreur : undefined}
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-doux"
        />
        {estMotDePasse && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            className="shrink-0 text-doux"
          >
            {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        )}
      </div>

      {erreur && (
        <p id={idErreur} className="flex items-start gap-1.5 text-[13px] font-semibold text-terracotta">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {erreur}
        </p>
      )}
    </div>
  );
}