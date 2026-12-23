# Base de données et sécurité

Ce document décrit la base de données de P'tit News (lot L1) : sa structure, qui a le droit de faire quoi, et comment le vérifier.

**Principe directeur :** tout est fermé par défaut, et on n'ouvre que le strict nécessaire (moindre privilège). La sécurité est assurée **par la base elle-même**, pas seulement par l'appli : même en contournant l'interface, un utilisateur ne peut pas accéder aux données d'une autre famille.

## Sommaire

- [Schéma](#schéma)
- [Les tables](#les-tables)
- [Qui peut faire quoi](#qui-peut-faire-quoi)
- [Fonctions](#fonctions)
- [Stockage des photos](#stockage-des-photos)
- [Anti-pause Supabase](#anti-pause-supabase)
- [Tests de sécurité](#tests-de-sécurité)
- [Travailler sur la base](#travailler-sur-la-base)
- [Limites connues](#limites-connues)

## Schéma

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1 compte = 1 profil"
    PROFILES ||--o{ FAMILY_MEMBERS : "appartient à"
    FAMILIES ||--o{ FAMILY_MEMBERS : "regroupe"
    FAMILIES ||--o{ POSTS : "contient"
    PROFILES ||--o{ POSTS : "publie"
    FAMILIES ||--o{ GAZETTE_RECIPIENTS : "envoie la gazette à"
    PROFILES |o--o{ GAZETTE_RECIPIENTS : "peut être"
    FAMILIES ||--o{ GAZETTES : "publie chaque mois"

    PROFILES {
        uuid id PK
        text first_name
        text avatar_path
    }
    FAMILIES {
        uuid id PK
        text name
        text invite_code "6 caractères, unique"
        uuid created_by FK
    }
    FAMILY_MEMBERS {
        uuid family_id PK
        uuid user_id PK
        text role "admin ou member"
    }
    POSTS {
        uuid id PK
        uuid family_id FK
        uuid author_id FK
        text caption "1 à 300 caractères"
        text photo_path "obligatoire"
        date issue_month "mois de la gazette"
    }
    GAZETTE_RECIPIENTS {
        uuid id PK
        uuid family_id FK
        text name
        text delivery "email ou postal"
        text email
        text postal_address
        uuid member_id FK "facultatif"
    }
    GAZETTES {
        uuid id PK
        uuid family_id FK
        date issue_month "un numéro par mois"
        text statut "en_cours, a_relire, valide, erreur"
        text etape "étape de composition"
        int compositions "5 par mois au maximum"
        jsonb histoire "résultat de chaque étape"
        text pdf_imprimeur
    }
```

## Les tables

| Table | Rôle | Points clés |
| --- | --- | --- |
| `profiles` | Prénom et photo de chaque compte | Créé automatiquement à l'inscription (trigger). `auth.users`, gérée par Supabase, n'est jamais exposée. |
| `families` | Une famille = un mur + une gazette | Code d'invitation de 6 caractères, sans caractères ambigus (0/O, 1/I), tiré avec un hasard cryptographique. |
| `family_members` | Qui est dans quelle famille, avec quel rôle | Une personne peut appartenir à plusieurs familles. Rôles : `admin` (gestionnaire) ou `member`. |
| `posts` | Une photo + une légende | Photo obligatoire, rangée dans le dossier de la famille. Le mois de parution est calculé à l'heure de Paris et ne peut pas être modifié. L'auteur est rempli par la base. |
| `gazette_recipients` | Qui reçoit la gazette, par e-mail ou par courrier | Données personnelles : accès réservé aux gestionnaires. Un destinataire peut avoir un compte, ou pas. |
| `gazettes` | Un numéro de la gazette : une famille, un mois | Créé et remis à zéro uniquement par `reserver_composition()`. Garde le résultat de chaque étape de composition (histoire, dessins, outils, pages, défauts). Un numéro validé ne change plus (trigger). |
| `failed_join_attempts` | Journal des codes d'invitation faux | Anti-force brute. Jamais accessible via l'API. |

**Suppressions en cascade :**

- Supprimer un compte supprime son profil, ses appartenances et ses posts.
- Supprimer une famille supprime ses membres, ses posts, ses destinataires et ses numéros.
- Si le créateur d'une famille supprime son compte, la famille reste.
- Si un destinataire relié à un compte supprime ce compte, il continue de recevoir la gazette.

## Qui peut faire quoi

La sécurité repose sur deux couches complémentaires :

- les **droits par colonne** (`grant` / `revoke`) : *quelles colonnes* un utilisateur peut toucher ;
- la **Row Level Security** (RLS) : *quelles lignes* il peut voir ou modifier.

Un visiteur non connecté (`anon`) n'a accès à aucune table.

| Table | Lire | Créer | Modifier | Supprimer |
| --- | --- | --- | --- | --- |
| `profiles` | Soi-même + les personnes de ses familles | Automatique (trigger) | Son prénom et sa photo | Avec le compte |
| `families` | Ses familles, code compris | Via `create_family()` | Le nom (gestionnaire) | — |
| `family_members` | Les membres de ses familles | Via `create_family()` / `join_family()` | Le rôle (gestionnaire) | Soi-même (quitter) ou un gestionnaire (retirer) |
| `posts` | Les posts de ses familles | Membre, en son nom | Sa propre légende | L'auteur, ou un gestionnaire |
| `gazette_recipients` | Gestionnaire | Gestionnaire | Gestionnaire | Gestionnaire |
| `gazettes` | Gestionnaire ; les membres, seulement un numéro validé | Via `reserver_composition()` | Gestionnaire, sauf le compteur, la famille, le mois et la date de validation ; plus rien une fois validé | — (avec la famille) |

**Défense en profondeur :** plusieurs règles sont doublées. Par exemple, l'auteur d'un post est rempli automatiquement, n'est pas modifiable (droits par colonne) **et** vérifié par la RLS.

## Fonctions

| Fonction | Rôle | Accès |
| --- | --- | --- |
| `create_family(name)` | Crée une famille ; le créateur devient gestionnaire | Connecté |
| `join_family(code)` | Rejoint une famille avec un code. Accepte `mrt-4k2`, `MRT 4K2`... Renvoie `null` si le code est faux. | Connecté |
| `regenerate_invite_code(family_id)` | Tire un nouveau code | Gestionnaire |
| `reserver_composition(family_id, mois)` | Compte une composition (5 par mois au maximum, erreur `PN012`), crée le numéro ou le remet à zéro. Refuse un numéro validé (`PN013`) ou un mois hors de la vie de la famille (`PN014`). Renvoie le nombre de compositions restantes. | Gestionnaire |
| `gazette_fichier_lisible(name)` / `gazette_fichier_modifiable(name)` | Utilisées par les règles du bucket `gazettes` | Connecté |
| `ping()` | Répond `pong`, sans lire aucune donnée | Tout le monde |

**Fonctions internes, non appelables depuis l'API :**

| Fonction | Rôle |
| --- | --- |
| `private.is_member(family_id)` / `private.is_admin(family_id)` | Utilisées par les règles RLS, pour éviter la récursion infinie |
| `private.shares_family_with(user_id)` | « Ai-je une famille en commun avec cette personne ? » |
| `public.handle_new_user()` | Crée le profil à l'inscription (trigger) |
| `public.generate_invite_code()` | Tire un code d'invitation |
| `private.proteger_gazette()` | Bloque toute modification d'un numéro validé ; date et signe la validation (trigger) |
| `private.gazette_du_fichier(name)` | Retrouve le numéro auquel appartient un fichier du bucket `gazettes` |

Les fonctions sensibles sont en `security definer` avec `search_path = ''`, pour éviter qu'on puisse leur substituer une fausse table. Les fonctions d'aide de la RLS sont rangées dans un schéma `private`, que l'API de Supabase n'expose pas.

### Revue du Security Advisor (L1)

| Remarque | Décision |
| --- | --- |
| `handle_new_user()` exécutable via l'API | Corrigé : droit d'exécution retiré (c'est une fonction de trigger). |
| `is_member`, `is_admin`, `shares_family_with` exécutables via l'API | Corrigé : déplacées dans le schéma `private`. |
| `create_family`, `join_family`, `regenerate_invite_code` exécutables par les utilisateurs connectés | Voulu : ce sont les actions de l'appli. Chacune vérifie elle-même les droits. |
| *Leaked Password Protection Disabled* | Au L1 : sans objet (pas encore de mot de passe). Depuis le L2 la connexion se fait par mot de passe : voir la revue L2 ci-dessous. |
| *RLS Enabled No Policy* sur `failed_join_attempts` | Voulu : table fermée à tous, alimentée uniquement par `join_family()`. |

### Revue du Security Advisor (L2)

| Remarque | Décision |
| --- | --- |
| `leave_family`, `remove_member`, `set_member_role` exécutables par les utilisateurs connectés | Voulu, comme au L1 : ce sont les actions de la page Famille. Chacune vérifie elle-même les droits (19 tests dans `member_management.sql`). |
| *Leaked Password Protection Disabled* | Accepté pour la V1 : 8 caractères minimum et limite de tentatives côté Supabase. À activer si le projet passe à une offre qui la propose. |

### Revue du Security Advisor (L4)

| Remarque | Décision |
| --- | --- |
| `reserver_composition` exécutable par les utilisateurs connectés | Voulu : c'est le bouton « Composer le numéro ». Elle vérifie elle-même que la personne est gestionnaire. |
| `gazette_fichier_lisible`, `gazette_fichier_modifiable` exécutables par les utilisateurs connectés | Voulu : les règles du bucket `gazettes` les appellent au nom de la personne connectée. Elles ne renvoient que vrai ou faux, pour la personne qui demande. |

**Anti-force brute :** `join_family()` refuse de continuer après 5 codes faux en 15 minutes. Les essais ratés sont enregistrés sans lever d'erreur, sinon l'annulation de la transaction effacerait l'enregistrement.

## Stockage des photos

Trois buckets **privés**, consultés uniquement par liens signés temporaires :

| Bucket | Chemin | Limite | Règles |
| --- | --- | --- | --- |
| `photos` | `{id_famille}/{id_post}.jpg` | 10 Mo, images uniquement | Lecture et envoi : membres de la famille. Pas de remplacement. Suppression : l'auteur ou un gestionnaire. |
| `avatars` | `{id_utilisateur}/avatar.jpg` | 5 Mo, images uniquement | Chacun gère le sien ; visible par les personnes de ses familles. |
| `gazettes` | `{id_famille}/{AAAA-MM}/…` (dessins, images des pages, PDF) | 50 Mo, PDF et images | Gestionnaire : tout, tant que le numéro n'est pas validé. Membres : lecture des fichiers d'un numéro validé. |

Depuis le L4, chaque photo a aussi une miniature de 1280 px (`{id_post}-mini.jpg`) pour le mur ; la photo elle-même fait 3200 px, pour l'impression.

Le premier dossier du chemin est lu par `storage_folder_uuid()`, qui renvoie `null` (donc un refus) si ce n'est pas un identifiant valide.

## Anti-pause Supabase

L'offre gratuite de Supabase met en pause un projet inactif pendant 7 jours. Le workflow [`.github/workflows/ping-supabase.yml`](../.github/workflows/ping-supabase.yml) appelle la fonction `ping()` tous les 3 jours. L'URL et la clé publique sont stockées dans les secrets GitHub du dépôt.

## Administrateur de la gazette

La table `private.administrateurs` (migration `acces_administrateur`) liste les comptes qui composent la gazette de **toutes** les familles sans en être membres. Elle est invisible depuis l'appli : on y ajoute un compte seulement depuis le SQL Editor.

Un administrateur peut **lire** les familles, les prénoms, les posts et les photos de toutes les familles, et **composer, corriger et valider** tous les numéros (réserver une composition, déposer les fichiers d'un numéro non validé). Il ne peut ni publier, ni modifier, ni supprimer un post, une photo ou un membre.

Dans l'appli, il doit aussi figurer dans `GAZETTE_IA_COMPOSITEURS`. L'écran **Gazette → Toutes les familles** (`/gazette/familles`) ouvre la gazette de n'importe quelle famille.

## Remise à zéro et environnement de test

Dans `supabase/scripts/` :

1. `remise-a-zero.sql` efface tout (comptes compris), après avoir vidé les buckets dans Storage.
2. `environnement-de-test.sql` recrée ton compte administrateur (même identifiant), Alice, Bruno, Chloé (tests de sécurité) et « Famille Martin (test) » avec les 20 posts fictifs d'octobre et de novembre.
3. `node --env-file=.env.local supabase/scripts/photos-de-test.mjs` dépose les photos fictives (il faut `TEST_MOT_DE_PASSE` dans `.env.local`).

## Tests de sécurité

Deux scripts, à lancer dans le **SQL Editor** de Supabase :

1. [`supabase/tests/seed_test_data.sql`](../supabase/tests/seed_test_data.sql) prépare le décor : 3 comptes, 2 familles, un post et une photo. Il peut être relancé sans risque.
2. [`supabase/tests/rls_checks.sql`](../supabase/tests/rls_checks.sql) lance **48 tests** : il se fait passer pour chaque utilisateur, tente une action autorisée ou interdite, note le résultat, puis annule tout.

**Prérequis :** créer `test-a@exemple.com`, `test-b@exemple.com` et `test-c@exemple.com` dans *Authentication → Users* (avec *Auto Confirm*), puis déposer une image dans le dossier de « Famille Un » du bucket `photos`.

Les tests couvrent les cinq tables, le stockage et le visiteur non connecté. Ils incluent des **contrôles positifs** (une action autorisée doit réussir), pour s'assurer que les refus sont de vrais refus et pas des erreurs de mise en place.

Tests de la gazette ajoutés au L4 (n°32 à 48) : qui voit quel numéro, qui peut composer, la 6e composition refusée, le compteur intouchable, un numéro validé figé, et les fichiers du bucket `gazettes`.

Tests des posts ajoutés au L3 (n°28 à 31) : changer la photo ou la famille d'un post, publier au nom de quelqu'un d'autre, ranger une photo hors du dossier de sa famille. Les autres cas demandés par l'issue #53 étaient déjà couverts : modifier la légende d'un autre (n°6), déposer une photo chez une autre famille (n°25), un gestionnaire supprime le post d'un membre (n°8), un membre supprime le post d'un autre (n°7).

**À relancer après chaque nouvelle migration.**

![Résultat des tests RLS](images/tests-rls1.png)
![Résultat des tests RLS](images/tests-rls2.png)


## Travailler sur la base

La structure de la base est décrite par les migrations de [`supabase/migrations/`](../supabase/migrations/), appliquées dans l'ordre. Une migration déjà appliquée n'est jamais modifiée : on corrige par une nouvelle migration.

```bash
npx supabase migration new nom_du_changement   # 1. créer le fichier, puis écrire le SQL
npm run db:push                                # 2. l'appliquer au projet Supabase
npm run db:types                               # 3. régénérer lib/database.types.ts
npm run db:status                              # vérifier l'état des migrations
```

Rejouer les tests de sécurité avant de commiter.

## Limites connues

| Limite | Conséquence | Prévu |
| --- | --- | --- |
| Supprimer un post ne supprime pas sa photo | Des photos orphelines peuvent rester dans le stockage | L3 : l'appli supprime les deux. Phase 2 : nettoyage automatique. |
| Un gestionnaire peut retirer son propre rôle | Une famille pourrait se retrouver sans gestionnaire | Phase 2 : garder au moins un gestionnaire. |
| Aucune sauvegarde sur l'offre gratuite de Supabase | Perte des données en cas d'incident | Phase 2 : export automatique régulier. |
| GitHub désactive les tâches programmées après 60 jours sans activité sur un dépôt public | Le ping anti-pause s'arrêterait | Surveiller les e-mails de GitHub. |
| Le journal des codes faux n'est jamais vidé | Croissance lente de la table | Phase 2 : purge des entrées de plus de 24 h. |
