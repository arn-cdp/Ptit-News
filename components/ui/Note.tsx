import type { LucideIcon } from "lucide-react";

export function Note({
  icone: Icone,
  children,
  ton = "neutre",
}: {
  icone: LucideIcon;
  children: React.ReactNode;
  ton?: "neutre" | "alerte";
}) {
  const alerte = ton === "alerte";
  return (
    <div
      role={alerte ? "alert" : undefined}
      className={`flex items-start gap-2.5 rounded-2xl p-3.5 text-[13px] leading-relaxed ${
        alerte ? "bg-terracotta-clair text-encre" : "bg-carte text-doux"
      }`}
    >
      <Icone aria-hidden className={`mt-0.5 size-[18px] shrink-0 ${alerte ? "text-terracotta" : ""}`} />
      <div>{children}</div>
    </div>
  );
}