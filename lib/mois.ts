// Calculs sur les mois de la gazette, toujours à l'heure de Paris
// (comme la colonne posts.issue_month remplie par la base).
// Un mois s'écrit « AAAA-MM », par exemple « 2026-12 ».

const FUSEAU = "Europe/Paris";
const FORMAT_MOIS = /^(\d{4})-(0[1-9]|1[0-2])$/;

// Le mois (AAAA-MM) d'une date, à Paris
export function moisDe(date: Date | string) {
  const parties = new Intl.DateTimeFormat("fr-CA", { timeZone: FUSEAU, year: "numeric", month: "2-digit" })
    .formatToParts(new Date(date));
  const annee = parties.find((p) => p.type === "year")?.value;
  const mois = parties.find((p) => p.type === "month")?.value;
  return `${annee}-${mois}`;
}

export function moisCourant() {
  return moisDe(new Date());
}

// « 2026-12 » si la valeur est un mois bien écrit, sinon null
export function lireMois(valeur: string | string[] | undefined) {
  return typeof valeur === "string" && FORMAT_MOIS.test(valeur) ? valeur : null;
}

// « 2026-12 » → « 2026-12-01 » (valeur de posts.issue_month)
export function premierJour(mois: string) {
  return `${mois}-01`;
}

// Nombre de mois entre deux mois (b - a)
export function ecart(a: string, b: string) {
  const [aa, am] = a.split("-").map(Number);
  const [ba, bm] = b.split("-").map(Number);
  return (ba - aa) * 12 + (bm - am);
}

// Décale un mois de n mois (n négatif = en arrière)
export function decaler(mois: string, n: number) {
  const [a, m] = mois.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

// « 2026-12 » → « décembre 2026 » (ou « décembre » sans l'année)
export function nomMois(mois: string, avecAnnee = true) {
  const [a, m] = mois.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    ...(avecAnnee && { year: "numeric" }),
    timeZone: "UTC",
  }).format(new Date(Date.UTC(a, m - 1, 15)));
}

// Le jour (AAAA-MM-JJ) d'une date, à Paris
export function jourDe(date: Date | string) {
  return new Intl.DateTimeFormat("fr-CA", { timeZone: FUSEAU }).format(new Date(date));
}

// « 2026-12-12 » → « Ven. 12 » (vignettes de la bande du mois)
export function etiquetteJour(jour: string) {
  const [a, m, j] = jour.split("-").map(Number);
  const nom = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(a, m - 1, j)));
  return `${nom.charAt(0).toUpperCase()}${nom.slice(1)} ${j}`;
}

// Où en est le mois : jours avant le bouclage (fin du mois) et part écoulée (0 à 1).
// Un mois passé est bouclé : 0 jour, part 1.
export function avancementMois(mois: string, maintenant = new Date()) {
  if (mois !== moisDe(maintenant)) return { joursRestants: 0, part: 1 };
  const [a, m] = mois.split("-").map(Number);
  const total = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const jour = Number(jourDe(maintenant).slice(8, 10));
  return { joursRestants: total - jour, part: jour / total };
}

// « à l'instant », « il y a 5 min », « il y a 2 h », « hier », « 12 déc. »
export function dateRelative(date: string, maintenant = new Date()) {
  const d = new Date(date);
  const minutes = Math.floor((maintenant.getTime() - d.getTime()) / 60000);

  if (minutes < 1) return "à l’instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  if (minutes < 24 * 60 && jourDe(d) === jourDe(maintenant)) return `il y a ${Math.floor(minutes / 60)} h`;

  const hier = new Date(maintenant.getTime() - 24 * 60 * 60 * 1000);
  if (jourDe(d) === jourDe(hier)) return "hier";

  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    ...(d.getFullYear() !== maintenant.getFullYear() && { year: "numeric" }),
    timeZone: FUSEAU,
  }).format(d);
}
