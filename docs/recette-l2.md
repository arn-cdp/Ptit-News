# Recette du lot L2 — Comptes et famille

**Jalon** : un 2e compte rejoint la famille avec le code.
**Date** : 17/12/2026 (téléphone) et 19/12/2026 (base, code, pages publiques) · **Version testée** : `0ab6acb`
**Appareils** : (ex. iPhone 13 / Safari, PC / Chrome)

Légende : ✅ conforme · ❌ défaut (lien vers l'issue) · ➖ non testé · 🟡 règle vérifiée en base ou dans le code, écran à confirmer sur téléphone

## 1. Parcours principal (le jalon)

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 1.1 | A s'inscrit sur téléphone (Gmail) | E-mail de confirmation reçu en boîte de réception, en français |✅|
| 1.2 | A clique sur le lien | Arrivée sur Bienvenue, « Bonjour A ! » | ❌ arrivé sur « Rejoindre une famille » (voir défauts) |
| 1.3 | A crée « Famille Recette » | Arrivée dans l'appli, A gestionnaire |✅|
| 1.4 | A partage le lien depuis la page Famille | Menu de partage du téléphone, lien envoyé par WhatsApp |✅|
| 1.5 | B (Outlook, non inscrit) ouvre le lien reçu | Inscription avec le bandeau « Tu es invité(e) » |✅|
| 1.6 | B s'inscrit et confirme son e-mail | E-mail reçu chez Outlook (pas en indésirables), puis écran d'invitation ou Bienvenue avec « code déjà prêt » | ✅ lien fonctionnel (19/12) ; e-mail arrivé en indésirables (voir 5.3) |
| 1.7 | B rejoint la famille | B apparaît dans la page Famille de A, « 2 membres » |✅|

## 2. Règles de création et d'adhésion

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 2.1 | A tente de créer une 2e famille (Bienvenue) | Carte « Créer » grisée, « Tu as déjà créé une famille » | 🟡 code : carte grisée si une famille créée existe ; base : PN002 (family_limits #2) |
| 2.2 | A ouvre /creer-famille à la main | Message « une seule création par compte » (PN002) | 🟡 base : PN002 ✅ (family_limits #2) ; le message s'affiche après avoir validé le formulaire, pas à l'ouverture de la page |
| 2.3 | B crée sa propre famille (B a alors 2 familles) | Création réussie, sélecteur « Tes familles » visible | 🟡 base : création ✅ (family_limits #1) ; code : sélecteur affiché dès 2 familles |
| 2.4 | C crée une famille, B tente de la rejoindre | Encadré « déjà 2 familles » (PN001), bouton grisé | 🟡 base : PN001 ✅ (family_limits #8, #9) ; code : encadré + bouton grisé. Remarque : le texte renvoie vers « ton profil », mais on quitte une famille depuis la page Famille |
| 2.5 | B réutilise le code de « Famille Recette » | « Tu fais déjà partie de cette famille » (PN004) | 🟡 base : PN004 ✅ (family_limits #6, #10) |
| 2.6 | 6 codes faux d'affilée (compte C) | « Trop d'essais », bouton grisé (PN003) | 🟡 base : PN003 au 6e essai ✅ (family_limits #12) ; code : bouton grisé |

## 3. Gestion des membres

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 3.1 | A nomme B gestionnaire | B « Gestionnaire », « Nommer » grisé pour les autres |✅|
| 3.2 | A retire le rôle de B | B redevient « Membre » |✅|
| 3.3 | A régénère le code | Nouveau code ; l'ancien lien ne marche plus | 🟡 base : test ponctuel (annulé ensuite) : le code change et l'ancien code est refusé ✅ |
| 3.4 | B quitte « Famille Recette » | B n'y figure plus ; sa page affiche son autre famille | 🟡 base : départ ✅ (member_management #12, #14) ; code : la famille quittée n'est plus « active », la suivante s'affiche |
| 3.5 | A, seul gestionnaire, tente de quitter | Bouton grisé avec la raison | 🟡 base : PN007 ✅ (member_management #13) ; code : bouton grisé + « Le dernier gestionnaire doit d'abord nommer quelqu'un d'autre » |

## 4. Compte et mot de passe

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| 4.1 | Connexion avec un mauvais mot de passe | « E-mail ou mot de passe incorrect » | 🟡 code : message prévu pour `invalid_credentials` (même message que l'adresse existe ou non) |
| 4.2 | Mot de passe oublié (Outlook) | E-mail reçu, nouveau mot de passe enregistré, e-mail d'alerte reçu | 🟡 config Supabase : e-mail d'alerte « mot de passe changé » activé ; parcours e-mail à faire sur téléphone (même risque Outlook que 1.6) |
| 4.3 | Photo de profil prise avec le téléphone | Photo recadrée, visible sur la page Famille de l'autre membre | ➖ téléphone uniquement (code : recadrage carré 512 px, JPEG, métadonnées GPS retirées) |
| 4.4 | Modifier son prénom | Nouveau prénom visible partout | 🟡 code : toutes les pages sont rafraîchies après l'enregistrement |
| 4.5 | Se déconnecter | Retour sur Connexion ; les pages protégées renvoient vers Connexion | 🟡 navigateur : sans session, `/`, `/famille`, `/profil`, `/bienvenue`, `/rejoindre`, `/creer-famille`, `/nouveau-mot-de-passe` → Connexion ✅ ; bouton à tester connecté |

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
| 6.1 | Toucher un champ sur iPhone | Pas de zoom automatique | 🟡 navigateur : tous les champs font 16 px (le code 26 px), seuil sous lequel iPhone zoome |
| 6.2 | Champ e-mail / code | Clavier adapté (@ pour l'e-mail, majuscules pour le code) | 🟡 code : `type="email"` ; code en `autoCapitalize="characters"` |
| 6.3 | Mot de passe | Le téléphone propose d'enregistrer / remplir le mot de passe | 🟡 code : `current-password` (connexion), `new-password` (inscription, nouveau mot de passe), `email` sur les adresses |
| 6.4 | Clavier ouvert sur les formulaires | Le bouton principal reste accessible en faisant défiler | ➖ téléphone uniquement |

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
| – | 1.2 : après confirmation, A arrive sur « Rejoindre une famille » au lieu de Bienvenue | Majeure | Reproduit le 19/12 avec un compte neuf, sans lien d'invitation : la piste du cookie est écartée. Cause : le modèle d'e-mail « Confirm signup » de Supabase renvoyait vers `next=/rejoindre`. Correction : `next=/` (le proxy envoie vers Bienvenue, ou vers l'invitation si un code est en attente). À rejouer |
| – | 1.6 : confirmation de B chez Outlook | – | Rejoué le 19/12 : le lien fonctionne. Seul problème : l'e-mail arrive en indésirables (même défaut que 5.3) |
| – | 2.4 : le message « déjà 2 familles » dit de quitter une famille « depuis ton profil », alors que le bouton « Quitter » est sur la page Famille | Mineure | Corrigé : « Pour rejoindre celle-ci, quitte d'abord l'une d'elles depuis sa page Famille. » |
| – | 5.3 : e-mail rangé en indésirables (Outlook) | Mineure | Hors code : réputation du domaine d'envoi, à suivre |

## Conclusion

Jalon atteint : **oui** pour le parcours principal (1.3, 1.4, 1.5, 1.7 : B a rejoint la famille de A avec le lien).

Reste avant de clore le lot :
- rejouer le 1.2 après la correction du modèle d'e-mail dans Supabase ;
- confirmer sur téléphone les lignes 🟡 et ➖ (sections 2, 3.3 à 3.5, 4 et 6) ;
- traiter les indésirables chez Outlook (5.3).