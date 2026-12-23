// P'tit News : dépose les photos fictives de l'environnement de test.
// À lancer une fois, après environnement-de-test.sql :
//   node --env-file=.env.local supabase/scripts/photos-de-test.mjs
// Il faut dans .env.local : TEST_MOT_DE_PASSE (celui des comptes de test).
// Chaque photo est déposée par son auteur connecté, comme dans l'appli : la RLS s'applique.
// Relancer le script ne double rien : une photo déjà déposée est laissée telle quelle.
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const MOT_DE_PASSE = process.env.TEST_MOT_DE_PASSE;
if (!URL_SUPABASE || !CLE || !MOT_DE_PASSE) {
  console.error("Il manque NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ou TEST_MOT_DE_PASSE dans .env.local.");
  process.exit(1);
}

const COMPTES = { Léa: "test-lea", Marc: "test-marc", Camille: "test-camille", Hugo: "test-hugo", Alice: "test-a" };
const COTE_MINI = 1280; // comme la miniature du mur (lib/photos/compresser.ts)

// Les photos à déposer : les 20 posts fictifs, plus celle du post d'Alice (tests de sécurité)
const aDeposer = [];
for (const mois of ["octobre", "novembre"]) {
  const dossier = `docs/ref_gazette/mois-fictifs/${mois}`;
  const { posts } = JSON.parse(await readFile(`${dossier}/mois.json`, "utf-8"));
  for (const p of posts) aDeposer.push({ prenom: p.prenom, fichier: `${dossier}/${p.fichier}`, nom: `test-${mois}-${p.fichier}` });
}
aDeposer.push({ prenom: "Alice", fichier: "docs/ref_gazette/mois-fictifs/octobre/05.jpg", nom: "alice.jpg" });

async function deposer(supabase, chemin, octets) {
  const { error } = await supabase.storage.from("photos").upload(chemin, octets, { contentType: "image/jpeg", upsert: false });
  if (error && !/exists|duplicate/i.test(error.message)) throw new Error(`${chemin} : ${error.message}`);
  return !error;
}

let deposees = 0;
for (const [prenom, compte] of Object.entries(COMPTES)) {
  const photos = aDeposer.filter((a) => a.prenom === prenom);
  if (!photos.length) continue;
  const supabase = createClient(URL_SUPABASE, CLE, { auth: { persistSession: false } });
  const { error } = await supabase.auth.signInWithPassword({ email: `${compte}@exemple.com`, password: MOT_DE_PASSE });
  if (error) throw new Error(`Connexion de ${compte} impossible : ${error.message}`);
  for (const a of photos) {
    // Le chemin vient du post créé par le SQL : {famille}/{nom}
    const { data: post } = await supabase.from("posts").select("photo_path").like("photo_path", `%/${a.nom}`).maybeSingle();
    if (!post) throw new Error(`Post introuvable pour ${a.nom} : as-tu lancé environnement-de-test.sql ?`);
    const octets = await readFile(a.fichier);
    const mini = await sharp(octets).resize(COTE_MINI, COTE_MINI, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
    if (await deposer(supabase, post.photo_path, octets)) deposees++;
    await deposer(supabase, post.photo_path.replace(/\.jpg$/, "-mini.jpg"), mini);
  }
  await supabase.auth.signOut();
  console.log(`${compte} : ${photos.length} photo(s) vérifiée(s)`);
}
console.log(`Terminé : ${deposees} photo(s) déposée(s).`);
