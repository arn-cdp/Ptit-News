import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function BoutonRetour({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="flex size-10 shrink-0 items-center justify-center rounded-full border border-ligne bg-carte"
    >
      <ChevronLeft aria-hidden className="size-5" />
    </Link>
  );
}