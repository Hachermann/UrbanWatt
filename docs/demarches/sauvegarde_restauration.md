# Sauvegarde et restauration de la base UrbanWatt

Ce document décrit comment sauvegarder la base `UrbanWatt`, la restaurer dans une base de test séparée, puis vérifier que la restauration est complète en comparant le nombre de lignes de chaque table.

La procédure principale passe par l'interface de pgAdmin. La même opération en ligne de commande est décrite en section 5, pour l'automatiser ou la rejouer à l'identique.

- [Principe](#principe)
- [1. Sauvegarder](#1-sauvegarder)
- [2. Récupérer le fichier sur le PC](#2-récupérer-le-fichier-sur-le-pc)
- [3. Restaurer dans une base de test](#3-restaurer-dans-une-base-de-test)
- [4. Vérifier la restauration](#4-vérifier-la-restauration)
- [5. Alternative en ligne de commande](#5-alternative-en-ligne-de-commande)
- [Points d'attention](#points-dattention)

---

## Principe

La fonction **Backup** de pgAdmin utilise `pg_dump`, l'outil de sauvegarde fourni avec PostgreSQL. La fonction **Restore** utilise `pg_restore`.

On utilise le format **Custom** : un fichier unique et compressé (environ 8 Mo pour la base du projet), qui se restaure avec `pg_restore`. La sauvegarde est cohérente même si la base est utilisée pendant l'opération : il n'est pas nécessaire de l'arrêter.

| Contenu | Sauvegardé ? |
|---|---|
| Schéma `urbanwatt`, tables et données | Oui |
| Clés primaires, clés étrangères, contraintes d'intégrité | Oui |
| Index (y compris ceux de `03_index.sql`) | Oui |
| Compteurs d'identifiants (`IDENTITY`) | Oui |
| Extensions utilisées par la base (par exemple `btree_gist`) | Oui |
| Réglages propres à la base (schéma par défaut `urbanwatt`) | Non |
| Utilisateurs et mots de passe PostgreSQL | Non |
| Configuration de pgAdmin (serveurs enregistrés) | Non |

L'absence des utilisateurs et des mots de passe est voulue : le fichier de sauvegarde ne contient aucun secret.

---

## 1. Sauvegarder

1. Dans l'arborescence de pgAdmin, faites un clic droit sur la base **UrbanWatt** (sous **Databases**, icône en forme de cylindre) > **Backup...**

   La fenêtre doit s'intituler **Backup (Database: UrbanWatt)**. Si elle affiche **Backup (Schema: urbanwatt)**, vous avez cliqué sur le schéma : fermez-la et recommencez depuis la base (voir [Points d'attention](#points-dattention)).
2. Dans l'onglet **General** :

   | Champ | Valeur |
   |---|---|
   | Filename | `UrbanWatt.dump` |
   | Format | **Custom** |

   Laissez les autres champs et les autres onglets tels quels.
3. Cliquez sur **Backup**.

Une notification apparaît en bas à droite. L'onglet **Processes** indique l'état de la sauvegarde et le détail de la commande exécutée.

---

## 2. Récupérer le fichier sur le PC

pgAdmin tourne dans un conteneur Docker. La sauvegarde est donc enregistrée dans l'espace de stockage de pgAdmin, à l'intérieur du conteneur, et non dans les dossiers Windows.

1. Ouvrez **Tools** > **Storage Manager**.
2. Sélectionnez `UrbanWatt.dump`, puis cliquez sur le bouton de téléchargement.
3. Rangez le fichier dans le dossier `sauvegardes` du projet.

> L'espace de stockage de pgAdmin est conservé dans le volume Docker `urbanwatt_pgadmin_data`. Il est supprimé si l'on réinitialise pgAdmin (voir `installation_pgadmin_postgres.md`). Pensez à télécharger la sauvegarde avant.

---

## 3. Restaurer dans une base de test

La restauration se fait dans une base **séparée** et **vide**, pour ne jamais toucher à la base de travail.

**Créer la base de test**

1. Clic droit sur **Databases** > **Create** > **Database...**
2. Database : `urbanwatt_test`, puis **Save**.

**Restaurer la sauvegarde**

1. Clic droit sur **urbanwatt_test** > **Restore...**
2. Dans l'onglet **General** :

   | Champ | Valeur |
   |---|---|
   | Format | **Custom or tar** |
   | Filename | `UrbanWatt.dump` (choisi dans l'espace de stockage de pgAdmin) |

3. Cliquez sur **Restore**, puis suivez l'avancement dans l'onglet **Processes**.

   La restauration doit se terminer sans erreur. Si pgAdmin signale un échec, ouvrez le détail du processus pour lire l'erreur : les tables et leurs lignes peuvent être présentes alors qu'une contrainte ou un index manque.

Si le fichier ne se trouve plus dans l'espace de stockage de pgAdmin, déposez-le à nouveau depuis le dossier `sauvegardes` avec le bouton d'envoi du **Storage Manager**.

---

## 4. Vérifier la restauration

On compare le nombre de lignes de chaque table entre la base d'origine et la base restaurée. Il n'est pas possible d'interroger deux bases dans une même requête : on exécute donc la requête ci-dessous deux fois, dans un Query Tool ouvert sur **UrbanWatt**, puis dans un Query Tool ouvert sur **urbanwatt_test**.

```sql
SELECT 'bornes' AS table_name,  COUNT(*) AS nb FROM urbanwatt.bornes
UNION ALL SELECT 'clients',           COUNT(*) FROM urbanwatt.clients
UNION ALL SELECT 'incidents',         COUNT(*) FROM urbanwatt.incidents
UNION ALL SELECT 'interventions',     COUNT(*) FROM urbanwatt.interventions
UNION ALL SELECT 'paiements',         COUNT(*) FROM urbanwatt.paiements
UNION ALL SELECT 'sessions_recharge', COUNT(*) FROM urbanwatt.sessions_recharge
UNION ALL SELECT 'stations',          COUNT(*) FROM urbanwatt.stations
UNION ALL SELECT 'techniciens',       COUNT(*) FROM urbanwatt.techniciens
UNION ALL SELECT 'vehicules',         COUNT(*) FROM urbanwatt.vehicules
ORDER BY table_name;
```

Les tables sont préfixées par `urbanwatt.`, car la base restaurée n'a pas de schéma par défaut (voir [Points d'attention](#points-dattention)).

Les deux résultats doivent être identiques. Avec le jeu de données du projet, on obtient :

| Table | Lignes |
|---|---:|
| `bornes` | 600 |
| `clients` | 15 000 |
| `incidents` | 5 000 |
| `interventions` | 4 162 |
| `paiements` | 217 300 |
| `sessions_recharge` | 250 000 |
| `stations` | 120 |
| `techniciens` | 120 |
| `vehicules` | 18 000 |

Des comptages identiques ne suffisent pas : une restauration peut copier toutes les lignes et perdre une contrainte ou un index. On compare donc aussi la structure, avec la requête ci-dessous, lancée elle aussi sur les deux bases :

```sql
SELECT
    (SELECT COUNT(*) FROM pg_indexes
     WHERE schemaname = 'urbanwatt')                      AS nb_index,
    (SELECT COUNT(*) FROM pg_constraint c
     JOIN pg_namespace n ON n.oid = c.connamespace
     WHERE n.nspname = 'urbanwatt' AND c.contype <> 'n') AS nb_contraintes;
```

Les deux résultats doivent être identiques : 21 index et 47 contraintes avec les scripts du projet.

La requête lit le catalogue `pg_constraint` et non la vue `information_schema.table_constraints` : cette vue ne liste pas les contraintes d'exclusion, elle ne verrait donc pas l'absence de `excl_sessions_borne_occupee`. Les contraintes `NOT NULL` (`contype = 'n'`) sont écartées, car PostgreSQL 18 les range dans ce catalogue et les versions précédentes non.

Une fois la vérification terminée, la base de test peut être supprimée : clic droit sur **urbanwatt_test** > **Delete**.

---

## 5. Alternative en ligne de commande

Les mêmes étapes, dans PowerShell. `pg_dump` et `pg_restore` sont lancés **dans le conteneur PostgreSQL**, pour avoir exactement la même version que le serveur : un `pg_dump` plus ancien que le serveur refuse de faire la sauvegarde.

**Sauvegarder**, puis copier le fichier dans le dossier `sauvegardes` :

```powershell
docker exec UrbanWatt-Postgres pg_dump -U postgres -d UrbanWatt -Fc -f /tmp/UrbanWatt.dump
docker cp UrbanWatt-Postgres:/tmp/UrbanWatt.dump C:\Users\Alexis\Documents\GitHub\UrbanWatt\sauvegardes\UrbanWatt.dump
```

| Option | Rôle |
|---|---|
| `-U postgres` | Utilisateur PostgreSQL |
| `-d UrbanWatt` | Base à sauvegarder (le nom respecte les majuscules) |
| `-Fc` | Format Custom, le même que dans pgAdmin |
| `-f /tmp/UrbanWatt.dump` | Fichier de sortie, écrit dans le conteneur |

**Restaurer** dans une base de test :

```powershell
docker exec UrbanWatt-Postgres createdb -U postgres urbanwatt_test
docker exec UrbanWatt-Postgres pg_restore -U postgres -d urbanwatt_test /tmp/UrbanWatt.dump
```

Pour restaurer plus tard à partir du fichier du dossier `sauvegardes`, recopiez-le d'abord dans le conteneur :

```powershell
docker cp C:\Users\Alexis\Documents\GitHub\UrbanWatt\sauvegardes\UrbanWatt.dump UrbanWatt-Postgres:/tmp/UrbanWatt.dump
```

**Supprimer** la base de test après vérification :

```powershell
docker exec UrbanWatt-Postgres dropdb -U postgres urbanwatt_test
```

> **Ne pas utiliser `docker exec ... pg_dump > fichier`.** La redirection `>` de PowerShell réencode la sortie de la commande et corrompt la sauvegarde. Il faut écrire le fichier dans le conteneur avec `-f`, puis le copier avec `docker cp`.

---

## Points d'attention

- **Sauvegarder la base, pas le schéma.** Problème rencontré le 29/11/2026 : la sauvegarde avait été lancée par un clic droit sur le schéma `urbanwatt`. pgAdmin ne sauvegarde alors que le contenu du schéma, sans l'extension `btree_gist` dont dépend la contrainte d'exclusion `excl_sessions_borne_occupee` (une borne ne sert qu'une session à la fois). À la restauration, la création de cette contrainte échoue (« data type integer has no default operator class for access method "gist" ») : les comptages sont identiques, mais la base restaurée a une contrainte et un index de moins. Une sauvegarde de la base entière contient l'extension et se restaure sans erreur.
- **Le schéma par défaut n'est pas restauré.** Le réglage « schéma par défaut = `urbanwatt` » appartient à la base, pas à son contenu, et `pg_dump` ne le sauvegarde pas. Dans la base restaurée, il faut préfixer les tables (`urbanwatt.clients`) ou commencer par `SET search_path TO urbanwatt;`. Pour rétablir le réglage : `ALTER DATABASE urbanwatt_test SET search_path TO urbanwatt, public;`
- **Restaurer dans une base vide.** Une restauration dans une base qui contient déjà les tables provoque des erreurs (« already exists ») et peut dupliquer des données.
- **Sauvegarder avant toute remise à zéro.** `docker compose down -v` supprime définitivement les données de la base, et la réinitialisation de pgAdmin supprime son espace de stockage.
- **Version de PostgreSQL.** Une sauvegarde se restaure sur la même version de PostgreSQL ou une version plus récente, pas sur une version plus ancienne.
- **Les fichiers `.dump` ne vont pas dans Git.** Ce sont des fichiers binaires volumineux, et les CSV du dépôt suffisent pour reconstruire la base. Pour éviter de les commiter par erreur, ajoutez `sauvegardes/*.dump` dans un fichier `.gitignore` à la racine du projet.
- **« utility not found » ou erreur de version dans pgAdmin.** pgAdmin ne trouve pas `pg_dump` ou `pg_restore` dans la bonne version. Vérifiez le chemin des outils dans **File** > **Preferences** > **Paths** > **Binary paths**.
