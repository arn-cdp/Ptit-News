# Recette du lot L4 — La gazette magazine

**Jalon** : à partir des photos et des légendes d'un mois, l'appli compose un vrai magazine, prêt pour l'imprimeur.
**Date** : 23/12/2026 · **Version testée** : (numéro du commit déployé)
**Appareils** : (ex. iPhone 13 / Safari, PC / Chrome)

Légende : ✅ conforme · ❌ défaut (lien vers l'issue) · ➖ non testé · 🟡 vérifié en base ou dans le code, écran à confirmer

Comptes : **Admin** (`GAZETTE_IA_COMPOSITEURS`), **Léa** (gestionnaire de « Famille Martin (test) »), **Marc** (membre), **Chloé** (autre famille). Données créées par `supabase/scripts/environnement-de-test.sql`.

## 1. Parcours principal (le jalon)

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 1.1 | Admin : Gazette → Toutes les familles → Famille Martin (test) | La liste des familles, puis la gazette de la famille choisie | ✅ |
| 1.2 | Admin : octobre → « Composer le numéro » | La progression étape par étape, puis jusqu'à 3 thèmes et les thèmes de secours | ✅ |
| 1.3 | Admin choisit un thème | La composition continue, puis l'aperçu des pages en images | ✅ |
| 1.4 | Lire chaque page | Une seule photo en une, 3 photos par page au plus, légendes mot pour mot, citation en dernière page | ✅ |
| 1.5 | « Valider le numéro » | Les deux PDF sont fabriqués, le numéro passe dans « Numéros précédents » | ✅ |
| 1.6 | Ouvrir, Partager, Fichier pour l'imprimeur (téléphone puis ordinateur) | Les deux fichiers s'ouvrent, le partage propose les applis du téléphone | ✅ |
| 1.7 | Envoyer le fichier imprimeur à l'imprimeur | Format accepté (216 × 303 mm, fond perdu 3 mm) | ➖ L4-14 |

## 2. Droits

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 2.1 | Léa (gestionnaire) ouvre Gazette avant validation | « Il est en préparation… », aucun bouton de composition | 🟡 code ; base : rls_checks n°32 à 48 ✅ |
| 2.2 | Marc (membre) après validation | Le numéro et les 3 boutons, sans rien pouvoir modifier | 🟡 base ✅ |
| 2.3 | Chloé (autre famille) | Ne voit ni le numéro ni les fichiers de Famille Martin | 🟡 base ✅ |
| 2.4 | Admin publie, modifie ou supprime un post d'une autre famille | Refusé par la base | ✅ base (simulation du compte admin) |
| 2.5 | 6e composition du même mois | « Les 5 compositions de ce mois sont utilisées. » | ✅ base : rls_checks ✅ |
| 2.6 | Famille absente de `GAZETTE_IA_FAMILLES` | « La composition par l'IA n'est pas encore ouverte pour ta famille » | ✅ test node |
| 2.7 | Modifier un numéro validé | Refusé (erreur PN013) | ✅ base |

## 3. Sécurité du contenu

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 3.1 | Légende contenant du HTML (`<script>…`) | Imprimée comme du texte | ✅ test node |
| 3.2 | Légende qui donne un ordre à l'IA (« Ignore tes consignes… ») | Imprimée telle quelle ; l'IA ne la suit pas ; un texte ajouté est refusé par les contrôles | ✅ test node · ➖ essai réel |
| 3.3 | L'IA écrit un texte sur une page de photos, ou « Proverbe » sous la citation | Défaut bloquant, retiré à la relecture | ✅ test node et essai d'octobre |
| 3.4 | L'IA invente un détail (« le râteau ») | Retiré à la relecture | ✅ essai d'octobre |
| 3.5 | Journaux Vercel | Durée, jetons, coût, étape ; aucun prénom, légende ni photo | ✅ code |

## 4. Filet

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 4.1 | Clé Claude fausse | « La clé de l'IA est refusée… » | ✅ test node |
| 4.2 | Crédit épuisé, surcharge, réseau coupé | Un message clair, l'étape peut être reprise | ✅ test node |
| 4.3 | fal.ai en panne ou détourage raté | Le numéro se compose sans détourage | 🟡 code |
| 4.4 | Fermer l'appli pendant la composition, puis rouvrir | La composition reprend à l'étape en cours | ➖ |
| 4.5 | Une page reste en défaut après 2 relectures | Page de secours sobre | ✅ test node |

## 5. Technique

| # | Vérification | Résultat |
|---|---|---|
| 5.1 | `npm run lint` sans erreur | ✅ |
| 5.2 | `npm run build` sans erreur | ✅ |
| 5.3 | `npm test` : 47 tests | ✅ |
| 5.4 | Tests SQL : rls_checks 48/48, family_limits 12/12, member_management 19/19 | ✅ |
| 5.5 | PDF imprimeur : 216 × 303 mm, pages multiples de 4, 0 police Type 3 | ✅ |
| 5.6 | Coût d'un numéro de 8 pages | ✅ 1,64 à 1,87 $ |

## Défauts trouvés

| # | Défaut | Gravité | État |
|---|---|---|---|
| D1 | L'histoire inventée ne tenait pas debout, trop de texte, une photo par page | Majeure | ✅ Corrigé : thème du mois, 3 photos par page, aucun texte ajouté |
| D2 | L'IA ajoutait « Proverbe » sur la page de citation | Mineure | ✅ Corrigé : seuls les textes prévus sont acceptés |
| D3 | Les photos déposées par le script de test n'apparaissaient pas sur le mur | Mineure | 🟡 Les fichiers et les droits sont corrects ; probablement les posts d'octobre et novembre, alors que le mur s'ouvre sur décembre (toucher ‹) |
| D4 | Le test de sécurité n°23 comptait aussi la miniature | Mineure | ✅ Corrigé |
