# P'tit News

> La gazette de la famille : chacun publie messages et photos depuis son téléphone, et ça devient un petit journal papier imprimé pour les grands-parents.

Projet personnel, mené en *build in public*, piloté par lots et des jalons. Afin d'être prêt pour le 25 décembre, et offrir un produit pour noël. 

## Statut

🚧 **Phase 1 en cours** : objectif V1 pour Noël 2026.

| Lot | Contenu | Jalon | État |
| --- | --- | --- | --- |
| L0 | Cadrage et setup | Page « Hello » en ligne | 🟡 En cours |
| L1 | Base de données et sécurité (RLS) | Un membre ne lit que les posts de sa famille | ⚪ À faire |
| L2 | Comptes et famille | Un 2e compte rejoint la famille avec un code | ⚪ À faire |
| L3 | Publication et mur | Publier depuis un téléphone et voir le post | ⚪ À faire |
| L4 | Gazette PDF | Un PDF A4 lisible et imprimable | ⚪ À faire |
| L5 | PWA et recette | 1 ou 2 proches publient sans aide | ⚪ À faire |
| L6 | Livraison | Gazette n°1 offerte le 25 décembre | ⚪ À faire |

La phase 2 (janvier à mars 2027) ajoutera le bouclage automatique, les commentaires, une gazette plus soignée, l'envoi postal, ainsi que des tests et une revue de sécurité.

## Stack

- **Next.js** (App Router) + **TypeScript** + **Tailwind CSS**
- **Supabase** : Postgres, Auth, Storage, Row Level Security
- **Vercel** : hébergement et déploiement continu
- Génération de la gazette en **PDF** à partir de HTML/CSS

## Lancer le projet en local

```bash
git clone https://github.com/arn-cdp/ptit-news.git
cd ptit-news
npm install
cp .env.example .env.local   # puis renseigner les clés Supabase
npm run dev
```

Puis ouvrir http://localhost:3000.

## Auteur

Arnaud, ancien conducteur de travaux en reconversion vers la data et l'IA, en Bachelor Informatique à l'ESGI Grenoble.
GitHub : [@arn-cdp](https://github.com/arn-cdp)
