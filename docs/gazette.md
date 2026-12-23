# La gazette magazine (L4)

Chaque mois, l'appli compose un magazine à partir des photos et des légendes de la famille, prêt pour l'imprimeur. Seul l'administrateur de P'tit News compose ; les membres lisent et téléchargent le numéro validé.

## Les étapes

| # | Étape | Qui | Résultat |
|---|---|---|---|
| 1 | Analyse | Claude regarde les photos (réduites à 1024 px) et lit les légendes | Jusqu'à 3 thèmes tirés des liens entre les photos, plus 4 thèmes de secours (saison, calendrier, couleurs, classique), une citation ou un proverbe par thème |
| 2 | Choix du thème | L'administrateur, sur l'écran Gazette | Le thème du numéro. Le code fait alors le plan des pages |
| 3 | Outils | node-vibrant, BiRefNet (fal.ai) | Les couleurs du numéro ; la photo de une détourée si elle s'y prête |
| 4 | Feuille de style | Claude | Le style commun du numéro |
| 5 | Pages | Claude, 3 pages par requête | Le HTML de chaque page |
| 6 | Relecture | Les contrôles du code, puis Claude qui regarde chaque page en image | Pages corrigées, 2 tours au plus ; une page encore en défaut devient une page de secours |
| 7 | Validation | L'administrateur | Les textes de la une et de la citation corrigés si besoin, une page refaite avec une consigne, puis les deux PDF |

Chaque étape est une requête à part (Vercel coupe une fonction après 300 s) et son résultat est enregistré dans la table `gazettes` : une composition interrompue reprend où elle s'était arrêtée.

### Le numéro

- **Une** : une seule photo, le titre du thème, un sous-titre de 8 mots au plus, le numéro et le mois.
- **Pages intérieures** : 3 photos par page au plus, dans l'ordre des dates, chacune avec sa légende, le prénom de la personne qui l'a publiée et la date. Aucun texte ajouté par l'IA, seulement des petits décors dessinés autour des photos.
- **Dernière page** : un proverbe ou une citation connue liée au thème.
- **Nombre de pages** : multiple de 4 (agrafage), de 4 à 24.

### Les règles que le code impose

- Les légendes, prénoms et dates sont imprimés **mot pour mot** : l'IA écrit `{{legende:p3}}`, le code met le vrai texte, échappé (une légende contenant du HTML reste du texte). L'IA peut ne pas reprendre une légende, jamais la modifier.
- Sur les pages de photos, tout texte de l'IA est refusé ; sur la une et la citation, seuls les mots prévus sont acceptés.
- Le HTML de l'IA est rendu par Chromium **sans JavaScript ni réseau** ; il n'est jamais affiché dans l'appli, qui montre des images des pages.
- Contrôles automatiques de chaque page : photos et légendes présentes une fois, texte à 12 mm au moins du bord, texte de 12 pt au moins, rien qui déborde, légende non cachée, adresses autorisées seulement.

## Les deux PDF

| | Écran | Imprimeur |
|---|---|---|
| Format | A4 (210 × 297 mm), fond perdu rogné | 216 × 303 mm, fond perdu de 3 mm |
| Photos | Allégées (1600 px pour la une) | Pleine qualité (3600 px pour la une), réduites seulement si le fichier dépasse 48 Mo |
| Polices | Incluses | Incluses, sans police Type 3 |

Les fichiers sont déposés dans le bucket privé `gazettes` (`{famille}/{AAAA-MM}/`), puis ouverts par des liens temporaires d'une heure (Vercel limite une réponse à 4,5 Mo).

## Coût et durée (essais de décembre 2026)

| Numéro de 8 pages | Coût | Durée |
|---|---|---|
| Octobre fictif | 1,64 $ | 5 min 35 s |
| Novembre fictif | 1,87 $ | 6 min 54 s |

L'étape la plus longue a duré 133 s. Le détourage coûte moins d'un centime, la fabrication des PDF ne coûte rien (environ 3 s).

Garde-fous de dépense : seul un compte de `GAZETTE_IA_COMPOSITEURS` compose, seulement pour les familles de `GAZETTE_IA_FAMILLES` (`*` pour toutes), **5 compositions par mois et par famille** (compteur tenu par la base), plafond de dépense chez Anthropic et fal.ai.

## Données envoyées à l'extérieur

| Service | Ce qui part | Ce qui ne part pas |
|---|---|---|
| Anthropic (Claude) | Les photos du mois réduites à 1024 px, les légendes, le prénom de la personne qui a publié, la date | Les adresses e-mail, les destinataires, les autres familles |
| fal.ai (BiRefNet) | La photo de une seulement, dans la requête elle-même | Aucun texte. La photo ne passe pas par le stockage public de fal.ai |

Les journaux de Vercel ne contiennent que la durée, le nombre de jetons, le coût estimé et l'étape : jamais de prénom, de légende ni de photo.

## Ce qui arrive en cas de panne

| Panne | Ce que voit l'administrateur |
|---|---|
| Clé Claude fausse | « La clé de l'IA est refusée : vérifie ANTHROPIC_API_KEY sur Vercel. » |
| Crédit Anthropic épuisé | « Le crédit de l'IA est épuisé… » |
| Claude surchargé ou injoignable | Un message qui invite à reprendre l'étape plus tard |
| fal.ai en panne, détourage raté | Rien : le numéro se compose sans détourage |
| Une page reste en défaut | Une page de secours sobre, écrite par le code |
| 6e composition du mois | « Les 5 compositions de ce mois sont utilisées. » |
| Compte non administrateur | Aucun bouton de composition ; la base refuse aussi |

## Limites connues

- Il faut au moins 3 photos dans le mois.
- Un fichier ne peut pas dépasser 50 Mo (offre gratuite de Supabase) : au-delà, les photos du PDF imprimeur sont réduites.
- Les citations d'auteur doivent être relues : l'IA privilégie les proverbes, et l'administrateur peut corriger le texte avant de valider.
- Le PDF imprimeur est en RVB : à confirmer avec l'imprimeur (L4-14).

## Licences

| Composant | Licence |
|---|---|
| puppeteer-core, sharp | Apache 2.0 |
| @sparticuz/chromium, node-vibrant, BiRefNet | MIT |
| Fraunces, DM Sans, Caveat (Fontsource) | SIL Open Font License 1.1 |
| Claude (Anthropic), fal.ai | Services payants, selon leurs conditions commerciales |
