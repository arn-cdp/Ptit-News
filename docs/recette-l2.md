# Recette du lot L2 — Comptes et famille

**Jalon** : un 2e compte rejoint la famille avec le code.
**Date** : 17/12/2026 · **Version testée** : (numéro du dernier commit déployé)
**Appareils** : (ex. iPhone 13 / Safari, PC / Chrome)

Légende : ✅ conforme · ❌ défaut (lien vers l'issue) · ➖ non testé

## 1. Parcours principal (le jalon)

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 1.1 | A s'inscrit sur téléphone (Gmail) | E-mail de confirmation reçu en boîte de réception, en français |✅|
| 1.2 | A clique sur le lien | Arrivée sur Bienvenue, « Bonjour A ! » | ❌ arrivé sur « Rejoindre une famille » (voir défauts) |
| 1.3 | A crée « Famille Recette » | Arrivée dans l'appli, A gestionnaire |✅|
| 1.4 | A partage le lien depuis la page Famille | Menu de partage du téléphone, lien envoyé par WhatsApp |✅|
| 1.5 | B (Outlook, non inscrit) ouvre le lien reçu | Inscription avec le bandeau « Tu es invité(e) » |✅|
| 1.6 | B s'inscrit et confirme son e-mail | E-mail reçu chez Outlook (pas en indésirables), puis écran d'invitation ou Bienvenue avec « code déjà prêt » | ❌ (voir défauts) |
| 1.7 | B rejoint la famille | B apparaît dans la page Famille de A, « 2 membres » |✅|

## 2. Règles de création et d'adhésion

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 2.1 | A tente de créer une 2e famille (Bienvenue) | Carte « Créer » grisée, « Tu as déjà créé une famille » | |
| 2.2 | A ouvre /creer-famille à la main | Message « une seule création par compte » (PN002) | |
| 2.3 | B crée sa propre famille (B a alors 2 familles) | Création réussie, sélecteur « Tes familles » visible | |
| 2.4 | C crée une famille, B tente de la rejoindre | Encadré « déjà 2 familles » (PN001), bouton grisé | |
| 2.5 | B réutilise le code de « Famille Recette » | « Tu fais déjà partie de cette famille » (PN004) | |
| 2.6 | 6 codes faux d'affilée (compte C) | « Trop d'essais », bouton grisé (PN003) | |

## 3. Gestion des membres

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 3.1 | A nomme B gestionnaire | B « Gestionnaire », « Nommer » grisé pour les autres |✅|
| 3.2 | A retire le rôle de B | B redevient « Membre » |✅|
| 3.3 | A régénère le code | Nouveau code ; l'ancien lien ne marche plus | |
| 3.4 | B quitte « Famille Recette » | B n'y figure plus ; sa page affiche son autre famille | |
| 3.5 | A, seul gestionnaire, tente de quitter | Bouton grisé avec la raison | |

## 4. Compte et mot de passe

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 4.1 | Connexion avec un mauvais mot de passe | « E-mail ou mot de passe incorrect » | |
| 4.2 | Mot de passe oublié (Outlook) | E-mail reçu, nouveau mot de passe enregistré, e-mail d'alerte reçu | |
| 4.3 | Photo de profil prise avec le téléphone | Photo recadrée, visible sur la page Famille de l'autre membre | |
| 4.4 | Modifier son prénom | Nouveau prénom visible partout | |
| 4.5 | Se déconnecter | Retour sur Connexion ; les pages protégées renvoient vers Connexion | |

## 5. E-mails

| # | Vérification | Attendu | Résultat |
|---|---|---|---|
| 5.1 | Gmail : « Afficher l'original » | SPF, DKIM et DMARC : PASS |✅|
| 5.2 | Outlook : « Afficher la source du message » | `spf=pass`, `dkim=pass`, `dmarc=pass` dans `Authentication-Results` |✅|
| 5.3 | Boîte de réception (pas indésirables) | Gmail ✅ / Outlook ✅ |❌|
| 5.4 | Expéditeur affiché | « P'tit News » <bonjour@ptitnews.arnaud-pdc.fr> |✅|

## 6. Confort mobile

| # | Vérification | Attendu | Résultat |
|---|---|---|---|
| 6.1 | Toucher un champ sur iPhone | Pas de zoom automatique | |
| 6.2 | Champ e-mail / code | Clavier adapté (@ pour l'e-mail, majuscules pour le code) | |
| 6.3 | Mot de passe | Le téléphone propose d'enregistrer / remplir le mot de passe | |
| 6.4 | Clavier ouvert sur les formulaires | Le bouton principal reste accessible en faisant défiler | |

## 7. Vérifications techniques

| # | Vérification | Attendu | Résultat |
|---|---|---|---|
| 7.1 | `npm run build` | Aucune erreur | ✅ |
| 7.2 | `npm run lint` | Aucune erreur | ✅ |
| 7.3 | `rls_checks.sql` | 27 ✅ | ✅ 27/27 |
| 7.4 | `family_limits.sql` | 12 ✅ | ✅ 12/12 |
| 7.5 | `member_management.sql` | 19 ✅ | ✅ 19/19 |
| 7.6 | Supabase → Advisors → Security | Aucune nouvelle alerte | ✅ 3 nouvelles fonctions RPC, voulues (voir docs/database.md) |

## Défauts trouvés

| Issue | Description | Gravité | Décision |
|---|---|---|---|
| – | Accès direct à `family_members` (UPDATE/DELETE) : contournait la règle « 1 à 2 gestionnaires » | Majeure | Corrigé par la migration `20261217150441`, avant la recette |
| – | Photo de la page Connexion : l'image était la capture entière de la maquette (titre « 10 — Connexion », cadre du téléphone, heure, formulaire) réduite en vignette | Mineure | Corrigé : image recadrée sur le collage de photos seul ; le titre est remplacé par le logo |
| – | Aucun chemin vers une deuxième famille : dès qu'on a une famille, plus aucun lien ne mène à Bienvenue, Rejoindre ou Créer (règle « 2 familles max » inatteignable sans taper l'adresse) | Majeure | Corrigé : carte « Ajouter une autre famille » sur la page Famille (si moins de 2 familles) et bouton retour sur Bienvenue |
| – | 1.2 : après confirmation, A arrive sur « Rejoindre une famille » au lieu de Bienvenue | À analyser | Piste : cookie d'invitation (24 h) resté sur le téléphone après un lien d'invitation ouvert plus tôt ; le proxy redirige alors vers `/rejoindre/CODE`. À rejouer sur un navigateur neuf |
| – | 1.6 : confirmation de B chez Outlook | À analyser | Piste : l'analyse des liens d'Outlook ouvre le lien avant B et consomme le jeton à usage unique (« Lien invalide »). À confirmer |
| – | 5.3 : e-mail rangé en indésirables (Outlook) | Mineure | Hors code : réputation du domaine d'envoi, à suivre |

## Conclusion

Jalon atteint : oui / non.