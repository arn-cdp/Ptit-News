# P'tit News

<img src="docs/images/logo/ptitnews-logo-horizontal.svg" alt="P'tit News" width="320">

> La gazette de la famille : chacun publie messages et photos depuis son téléphone, et ça devient un petit journal papier imprimé pour les grands-parents.

Projet personnel, mené en *build in public*, piloté par lots, avec des jalons et des critères de réception.

**Démo :** https://ptit-news.vercel.app

![Ping Supabase](https://github.com/arn-cdp/Ptit-News/actions/workflows/ping-supabase.yml/badge.svg)

## Statut

🚧 **Phase 1 en cours** : objectif V1 pour Noël 2026.

| Lot | Contenu | Jalon | État |
| --- | --- | --- | --- |
| L0 | Cadrage et setup | Page « Hello » en ligne | ✅ Terminé (`v0.0.1`) |
| L1 | Base de données et sécurité (RLS) | Un membre ne lit que les posts de sa famille | ✅ Terminé (`v0.0.2`) |
| L2 | Comptes et famille | Un 2e compte rejoint la famille avec un code | ✅ Terminé (`v0.0.3`) |
| L3 | Publication et mur | Publier depuis un téléphone et voir le post | ✅ Terminé (`v0.0.4`) |
| L4 | Gazette magazine | L'IA compose un magazine prêt pour l'imprimeur | 🟡 En recette (`v0.0.5`) |
| L5 | PWA et recette | 1 ou 2 proches publient sans aide | ⚪ À faire |
| L6 | Livraison | Gazette n°1 offerte le 25 décembre | ⚪ À faire |

Cahiers de recette : [L2](docs/recette-l2.md) · [L3](docs/recette-l3.md) · [L4](docs/recette-l4.md)

La phase 2 (janvier à mars 2027) ajoutera le bouclage automatique, les commentaires, une gazette plus soignée, l'envoi postal, des tests de l'interface et des sauvegardes automatiques.

## Ce que fait l'appli

- **Compte** : inscription par e-mail et mot de passe, confirmation d'adresse, mot de passe oublié, profil avec photo
- **Famille** : créer sa famille ou en rejoindre une avec un code ou un lien d'invitation (2 familles au maximum), gérer les membres
- **Publier** : prendre une photo sur le moment ou la choisir dans la galerie, ajouter une légende (300 caractères). La photo est réduite et nettoyée (sens, position GPS) dans le téléphone avant l'envoi
- **Le mur** : le numéro du mois (« Décembre n°3 »), la jauge du numéro avant le bouclage, une bande de vignettes par jour, puis le fil des posts ; navigation vers les numéros précédents
- **Modifier et modérer** : l'auteur modifie sa légende ou supprime son post ; un gestionnaire peut retirer le post d'un membre
- **La gazette** : chaque mois, l'IA propose un thème à partir des photos et des légendes, puis compose le magazine (une photo en une, 3 photos par page avec leurs légendes mot pour mot, un proverbe pour finir). L'administrateur choisit le thème, relit et valide ; toute la famille ouvre, partage ou télécharge le PDF, avec une version pour l'imprimeur. Détails : [docs/gazette.md](docs/gazette.md)
- **Installable** : l'appli s'ajoute à l'écran d'accueil du téléphone, avec son icône

## Stack

- **Next.js** (App Router) + **TypeScript** + **Tailwind CSS**
- **Supabase** : Postgres, Auth, Storage, Row Level Security
- **Vercel** : hébergement et déploiement continu
- **GitHub Actions** : tâche programmée anti-pause de Supabase
- **Claude** (Anthropic) compose la gazette, **fal.ai** (BiRefNet) détoure la photo de une
- Gazette en **PDF** à partir de HTML/CSS, rendue par **Chromium** (puppeteer-core, @sparticuz/chromium)

## Sécurité

Les données d'une famille ne sont visibles que par ses membres. Cette règle est appliquée **par la base de données elle-même**, pas seulement par l'interface : même en contournant l'appli, un utilisateur ne peut pas lire les posts d'une autre famille.

- **Row Level Security** sur toutes les tables, et **droits par colonne** (moindre privilège)
- Photos dans des espaces de stockage **privés**, consultés par liens temporaires
- Codes d'invitation tirés au hasard cryptographique, avec une **limite anti-force brute**
- Adresses des destinataires de la gazette réservées aux gestionnaires
- **79 tests automatiques** de sécurité en SQL, rejoués après chaque migration, et 47 tests de la gazette (`npm test`)
- HTML de l'IA rendu **sans JavaScript ni réseau**, jamais affiché dans l'appli
- Revue du Security Advisor de Supabase : 0 erreur, chaque remarque traitée ou justifiée

👉 Détails, schéma et tests : [docs/database.md](docs/database.md)

## Conception

![Maquette et zonning V1](docs/maquettes/maquette-zonning-v1.png)

- [Maquettes des écrans (Figma)](https://www.figma.com/design/uerLcLXXuepZ1fMoN5z7kN/P-tit-News-%E2%80%94-Zoning-V1) : zoning V1, comptes et famille (L2), publication et mur (L3)
- [Arborescence et userflows (FigJam)](https://www.figma.com/board/UIlXujBLGJnTejarBjPxFC/P-tit-News-%E2%80%94-Arborescence-et-userflows?node-id=0-1&t=4zIVP7BF0jkZP4k9-1)

Direction visuelle : fond « papier » crème, accent terracotta, titres en Fraunces et textes en DM Sans. Inspirations : Retro (titre éditorial du numéro, bande de vignettes) et Instagram (fil de grandes photos, barre d'onglets). Toutes les données des maquettes sont fictives.

## Structure du projet

```
app/                    Pages et composants de l'appli (Next.js)
app/(appli)/            Écrans avec la barre d'onglets : mur, famille, profil
app/publier/            Écran Publier
components/             Composants partagés (barre d'onglets, boutons, fenêtres…)
lib/                    Supabase, famille active, photos, calculs de mois
lib/gazette/            La gazette : analyse, mise en page par l'IA, contrôles, moteur PDF
lib/database.types.ts   Types TypeScript générés depuis la base
public/icones/          Icônes de l'appli installée
supabase/migrations/    Structure de la base, migration par migration
supabase/scripts/       Remise à zéro de la base et environnement de test
supabase/tests/         Données de test et tests de sécurité RLS
docs/                   Documentation et maquettes
.github/workflows/      Tâches automatiques (ping anti-pause)
```

## Lancer le projet en local

```bash
git clone https://github.com/arn-cdp/Ptit-News.git
cd Ptit-News
npm install
cp .env.example .env.local   # puis renseigner les clés Supabase
npm run dev
```

Puis ouvrir http://localhost:3000.

### Base de données

Avec un projet Supabase à soi :

```bash
npx supabase login
npx supabase link --project-ref <id-du-projet>
npm run db:push      # applique les migrations
npm run db:types     # régénère les types TypeScript
npm run db:status    # état des migrations
```

> Le script `db:types` contient l'identifiant du projet d'origine : le remplacer par le sien.

## Auteur

Arnaud, en reconversion, en Bachelor Informatique à l'ESGI Grenoble.
GitHub : [@arn-cdp](https://github.com/arn-cdp)
