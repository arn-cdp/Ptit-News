# Recette du lot L3 — Publication et mur

**Jalon** : publier depuis un téléphone et voir le post sur le mur.
**Date** : 19/12/2026 · **Version testée** : (numéro du commit déployé)
**Appareils** : (ex. iPhone 13 / Safari, Android / Chrome, PC / Chrome)

Légende : ✅ conforme · ❌ défaut (lien vers l'issue) · ➖ non testé · 🟡 vérifié en base ou dans le code, écran à confirmer sur téléphone

## 1. Parcours principal (le jalon)

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 1.1 | A publie une photo de la galerie (iPhone) | Retour au mur, le post est en haut | ✅ |
| 1.2 | A prend une photo sur le moment (bouton « Prendre une photo ») | L'appareil photo s'ouvre, la photo est publiée dans le bon sens | ❌ puis corrigé, à rejouer (voir défauts) |
| 1.3 | B publie depuis Android (galerie puis appareil photo) | Même résultat que sur iPhone | ➖ |
| 1.4 | B ouvre le mur | B voit le post de A : photo, prénom, avatar, « il y a X min », légende | ✅ |
| 1.5 | C (autre famille) ouvre son mur | C ne voit pas les posts de « Famille Recette » | 🟡 base : rls_checks n°2 et n°24 ✅ |

## 2. Écran Publier

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 2.1 | Ouvrir Publier | « Pour la gazette de décembre », bouton « Publier » grisé | 🟡 prévu dans le code, à cocher |
| 2.2 | Photo choisie, légende vide | Aperçu visible, bouton toujours grisé | 🟡 prévu dans le code, à cocher |
| 2.3 | Écrire 300 caractères | Le compteur affiche 300/300 en terracotta, la saisie s'arrête | 🟡 prévu dans le code, à cocher |
| 2.4 | Toucher deux fois « Publier » | « Envoi… », un seul post créé | 🟡 prévu dans le code, à cocher |
| 2.5 | Photo de 8 Mo prise au téléphone | Envoyée en moins de 1,5 Mo, dans le bon sens, sans position GPS | ➖ vérifier la taille dans Supabase → Storage → photos |
| 2.6 | Fichier HEIC sur ordinateur | Message « Ce format de photo n'est pas lu… » | ➖ |
| 2.7 | Mode avion pendant l'envoi | Message « Pas de connexion », aucune photo orpheline dans Storage après la visite suivante de Publier | ➖ |
| 2.8 | Membre d'une seule des 2 familles, sélecteur sur l'autre | Le post part dans la famille affichée (nom rappelé sous le titre) | ➖ |

## 3. Le mur

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 3.1 | Ordre des posts | Du plus récent au plus ancien | 🟡 prévu dans le code, à cocher |
| 3.2 | Dates | « à l'instant », « il y a 2 h », « hier », « 12 déc. » | 🟡 prévu dans le code, à cocher |
| 3.3 | Mur vide (mois en cours) | « Aucun post pour l'instant. Publie le premier ! » + bouton vers Publier | 🟡 prévu dans le code, à cocher |
| 3.4 | Chargement (réseau lent) | Squelettes, puis les posts | ➖ |
| 3.5 | Photo introuvable ou lien expiré (page laissée ouverte plus d'1 h) | Cadre « Photo indisponible » au lieu d'une image cassée | ➖ |
| 3.6 | Jauge du numéro | « X souvenirs dans ce numéro », « bouclage dans X j », barre jaune qui avance avec le mois ; « numéro bouclé » pour un mois passé | 🟡 prévu dans le code, à cocher |
| 3.7 | Bande du mois | Une vignette par jour (« Ven. 12 »), les jours récents à droite, tuile ＋ vers Publier (mois en cours) ; toucher un jour descend jusqu'à ses posts | 🟡 prévu dans le code, à cocher |

## 4. Numéro et mois

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 4.1 | En-tête | Nom de la famille (avec ˅ si 2 familles), « Décembre n°3 » (n°1 = mois de création de la famille) | 🟡 prévu dans le code, à cocher |
| 4.2 | Flèche ‹ | `/?mois=2026-11`, posts de novembre ; flèche grisée au n°1 | 🟡 prévu dans le code, à cocher |
| 4.3 | Mois en cours | Flèche › grisée | 🟡 prévu dans le code, à cocher |
| 4.4 | URL partagée `/?mois=…` | Le destinataire arrive sur le même mois | 🟡 prévu dans le code, à cocher |
| 4.5 | URL `/?mois=2030-01` ou `/?mois=abc` | Retour au mois en cours | 🟡 prévu dans le code, à cocher |

## 5. Modifier, supprimer, modérer

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 5.1 | A modifie sa légende | Nouvelle légende affichée, compteur présent | ✅ |
| 5.2 | Menu « ⋯ » sur le post d'un autre (B membre) | Pas de menu | 🟡 prévu dans le code, à cocher |
| 5.3 | A supprime son post | Confirmation, le post disparaît du mur | ✅ |
| 5.4 | Supabase → Storage → photos | La photo du post supprimé n'existe plus | ✅ |
| 5.5 | A (gestionnaire) supprime le post de B | Texte de modération, post et photo supprimés | ✅ |

## 6. Barre d'onglets et confort mobile

| # | Vérification | Attendu | Résultat |
|---|---|---|---|
| 6.1 | Barre d'onglets noire flottante : Gazette, ＋, Famille, Profil | L'onglet actif est en blanc, les autres en gris | 🟡 prévu dans le code, à cocher |
| 6.2 | Bas de l'écran (iPhone avec encoche) | La barre ne cache aucun contenu | 🟡 prévu dans le code, à cocher |
| 6.3 | Connexion, inscription, bienvenue, Publier | Pas de barre d'onglets | 🟡 prévu dans le code, à cocher |
| 6.4 | Champ légende sur iPhone | Pas de zoom automatique (16 px) | 🟡 code : `text-base` |

## 7. Vérifications techniques

| # | Vérification | Attendu | Résultat |
|---|---|---|---|
| 7.1 | `npm run build` | Aucune erreur | ✅ |
| 7.2 | `npm run lint` | Aucune erreur | ✅ |
| 7.3 | `rls_checks.sql` | 31 ✅ (dont 4 nouveaux tests des posts, n°28 à 31) | ✅ 31/31 |
| 7.4 | `family_limits.sql` | 12 ✅ | ✅ 12/12 |
| 7.5 | `member_management.sql` | 19 ✅ | ✅ 19/19 |
| 7.6 | Supabase → Advisors → Security | Aucune nouvelle alerte | ✅ mêmes remarques qu'au L2, toutes justifiées |

## Défauts trouvés

| Issue | Description | Gravité | Décision |
|---|---|---|---|
| – | Impossible de prendre une photo sur le moment : le champ n'ouvrait que la galerie | Majeure | Corrigé : bouton « Prendre une photo » (champ avec `capture="environment"`) à côté de « Galerie ». À rejouer (1.2) |

## Conclusion

Jalon atteint : **oui** (publication depuis la galerie et affichage sur le mur d'un autre membre).

Reste avant de clore le lot :
- rejouer 1.2 (appareil photo) sur iPhone et Android ;
- tester les lignes ➖ (Android, photo lourde, HEIC, mode avion, réseau lent, lien expiré).
