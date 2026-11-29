# Installation de PostgreSQL, pgAdmin et du portail avec Docker

La base UrbanWatt, pgAdmin et le portail web se lancent avec une seule commande. Au premier démarrage, la base est créée et remplie automatiquement à partir des fichiers du dépôt.

## Prérequis

Docker Desktop installé et démarré (« Engine running » en bas à gauche de la fenêtre).

## Premier lancement

1. **Créer le fichier de configuration.** Dans le dossier `infra`, copiez `.env.example` en `.env`, puis remplacez les trois mots de passe : `POSTGRES_PASSWORD` (administrateur de la base), `APP_DB_PASSWORD` (rôle applicatif du portail) et `PGADMIN_PASSWORD`. Choisissez trois mots de passe longs et différents. Le fichier `.env` est ignoré par Git.

   ```powershell
   cd infra
   copy .env.example .env
   ```

2. **Libérer les ports si besoin.** Si d'anciens conteneurs PostgreSQL ou pgAdmin tournent déjà (créés avec `docker run`), arrêtez-les pour libérer les ports 5432 et 5050. Leurs données ne sont pas supprimées.

   ```powershell
   docker ps
   docker stop <nom_du_conteneur>
   ```

3. **Lancer**, toujours depuis le dossier `infra` :

   ```powershell
   docker compose up -d --build
   ```

   `--build` construit l'image du portail web. Il est nécessaire au premier lancement et après chaque modification du code de `app/`.

Au premier démarrage, PostgreSQL exécute les scripts de `sql/init`, dans l'ordre de leur nom :

| Script | Rôle |
|---|---|
| `01_UrbanWatt.sql` | Crée le schéma `urbanwatt`, en fait le schéma par défaut de la base, puis crée les 9 tables et leurs clés étrangères |
| `02_charger_csv_postgresql.sql` | Charge les 9 fichiers CSV de `sql/data` et recale les compteurs d'identifiants |
| `03_index.sql` | Crée les index décrits dans `creation_index.md` |
| `04_contrainte_integrite.sql` | Ajoute les contraintes d'intégrité (`CHECK`, `UNIQUE`, exclusion) |
| `05_role_applicatif.sql` | Crée le rôle `urbanwatt_app` du portail, qui ne peut que lire ce que le portail affiche |

pgAdmin et le portail attendent la fin de ces scripts avant de démarrer. Comptez une à deux minutes.

Le détail de l'import et des anomalies trouvées dans les données est dans `ajout_tables_et_données.md`.

### Mettre à jour une installation existante

Les scripts de `sql/init` ne s'exécutent que sur une base vide. Si la base a été créée avant l'ajout d'un script (par exemple `04` ou `05`), il faut la recréer :

```powershell
docker compose down -v
docker compose up -d --build
```

`down -v` supprime les données de la base et la configuration de pgAdmin. La base est entièrement reconstruite à partir des CSV. Si vous avez fait des modifications à la main dans la base, sauvegardez-la d'abord (voir `sauvegarde_restauration.md`).

## Se connecter

**Portail web** : ouvrez http://localhost:8000. Il affiche les stations, puis les bornes d'une station. Son fonctionnement est décrit dans `app/README.md`.

**pgAdmin** : ouvrez http://localhost:5050 et connectez-vous avec `PGADMIN_EMAIL` et `PGADMIN_PASSWORD` (valeurs de `.env`).

### Enregistrer le serveur dans pgAdmin

Le serveur **UrbanWatt** est normalement déjà présent dans le panneau de gauche, sous **Servers** : il est déclaré dans `infra/pgadmin/servers.json`. Au premier clic, pgAdmin demande le mot de passe `POSTGRES_PASSWORD` ; cochez « Save password » pour ne plus le saisir.

pgAdmin ne lit ce fichier qu'à son tout premier démarrage. Si le serveur n'apparaît pas, enregistrez-le à la main : clic droit sur **Servers** > **Register** > **Server**. Remplissez les deux onglets ci-dessous et laissez les autres tels quels.

**Onglet General**

| Champ | Valeur |
|---|---|
| Name | `UrbanWatt` (nom affiché dans pgAdmin, au choix) |

**Onglet Connection**

| Champ | Valeur |
|---|---|
| Host name/address | `postgres` |
| Port | `5432` |
| Maintenance database | `UrbanWatt` (valeur de `POSTGRES_DB`, majuscules comprises) |
| Username | `postgres` (valeur de `POSTGRES_USER`) |
| Password | valeur de `POSTGRES_PASSWORD` dans `infra/.env` |
| Save password? | activé |

Cliquez sur **Save**. Les tables se trouvent dans **Databases** > **UrbanWatt** > **Schemas** > **urbanwatt** > **Tables**.

> **Host n'est pas le nom du serveur.** Ce champ attend l'adresse de PostgreSQL dans le réseau Docker, c'est-à-dire le nom du service dans `docker-compose.yaml` : `postgres`. Le nom du conteneur, `UrbanWatt-Postgres`, fonctionne aussi. `localhost` ne fonctionne pas ici : pgAdmin tourne lui-même dans un conteneur, et pour lui `localhost` désigne son propre conteneur.

### Exécuter des requêtes

Les requêtes s'exécutent sans préfixe ni `SET search_path` : `urbanwatt` est le schéma par défaut de la base. `SELECT * FROM clients;` fonctionne directement.

### Depuis un autre client

Les ports ne sont ouverts que sur ce PC (`127.0.0.1`) : une autre machine du réseau ne peut joindre ni la base, ni pgAdmin, ni le portail.

DBeaver, psql installé sur la machine, etc. : hôte `localhost`, port `5432`, base `UrbanWatt`, utilisateur et mot de passe de `.env`.

## Commandes utiles

Toutes se lancent depuis le dossier `infra`.

| Commande | Effet |
|---|---|
| `docker compose ps` | État des conteneurs. `UrbanWatt-Postgres` et `urbanwatt-app` doivent être `healthy` |
| `docker compose logs postgres` | Journal de la base, dont le nombre de lignes chargées par table |
| `docker compose logs app` | Journal du portail, dont le détail des erreurs techniques |
| `docker compose up -d --build app` | Reconstruit et relance le portail seul, après une modification de son code |
| `docker compose down` | Arrête les conteneurs. Les données sont conservées |
| `docker compose down -v` | Arrête et supprime les données. Le prochain `up` recrée tout depuis les CSV |

## Points d'attention

- **Les scripts de `sql/init` ne s'exécutent que si la base est vide.** Après avoir modifié un script ou un CSV, repartez de zéro : `docker compose down -v`, puis `docker compose up -d --build`.
- **Pour la même raison, changer un mot de passe dans `.env` après le premier lancement n'a aucun effet** sur la base existante. Il faut repartir de zéro, ou changer le mot de passe dans PostgreSQL (`ALTER USER postgres PASSWORD '...';`).
- **Ne placez pas d'autres fichiers `.sql` dans `sql/init`.** Tout ce qui s'y trouve est exécuté automatiquement, et une erreur interrompt le démarrage. Les requêtes du projet sont dans `sql/03_requetes.sql`.
- **« port is already allocated »** : un autre programme ou conteneur utilise déjà le port. Arrêtez-le, ou changez `POSTGRES_PORT`, `PGADMIN_PORT` ou `APP_PORT` dans `.env`.
- **Le portail affiche « Base de données indisponible »** : la base est arrêtée, ou le rôle `urbanwatt_app` n'existe pas encore (base créée avant le script `05`, voir « Mettre à jour une installation existante »), ou `APP_DB_PASSWORD` a changé dans `.env` après la création de la base. `docker compose logs app` indique la cause exacte.
- **Le conteneur `UrbanWatt-Postgres` s'arrête au premier démarrage** : un script de `sql/init` a échoué. L'erreur est indiquée par `docker compose logs postgres`. Corrigez-la, puis repartez de zéro avec `down -v` et `up -d`.

## Problèmes rencontrés et solutions

### « failed to resolve host 'UrbanWatt' » à l'enregistrement du serveur

**Cause :** le champ Host name/address contenait `UrbanWatt`, le nom donné au serveur. Aucune machine ne porte ce nom dans le réseau Docker, donc pgAdmin ne peut pas la trouver.

**Solution :** mettre `postgres` dans Host name/address (le nom du service PostgreSQL dans `docker-compose.yaml`), et garder `UrbanWatt` uniquement dans le champ Name de l'onglet General.

### Nom de la base différent entre `.env` et `servers.json`

**Cause :** la base a été renommée `UrbanWatt` dans `.env`, alors que `servers.json` indiquait encore `urbanwatt`. Pour PostgreSQL, ce sont deux bases différentes : le nom d'une base respecte les majuscules.

**Solution :** le nom `UrbanWatt` a été reporté partout : `infra/.env.example`, `infra/pgadmin/servers.json` et la valeur par défaut de `POSTGRES_DB` dans `docker-compose.yaml`. Dans pgAdmin, saisir `UrbanWatt` en Maintenance database, avec les majuscules.

Si pgAdmin répond « database "UrbanWatt" does not exist », la base a été créée avant le changement de nom dans `.env` et porte encore l'ancien nom. Mettre `postgres` en Maintenance database pour se connecter, puis lire son nom exact dans **Databases**.

### Le serveur enregistré automatiquement n'a pas pris en compte une modification

**Cause :** pgAdmin ne lit `infra/pgadmin/servers.json` qu'à son tout premier démarrage. Une modification ultérieure du fichier est ignorée.

**Solution :** enregistrer le serveur à la main (voir « Enregistrer le serveur dans pgAdmin »), ou réinitialiser la configuration de pgAdmin. Cette réinitialisation ne touche pas aux données de la base :

```powershell
docker compose down
docker volume rm urbanwatt_pgadmin_data
docker compose up -d
```

## Rôle applicatif du portail

Le portail web ne se connecte jamais avec `postgres`, qui a tous les droits. Il utilise le rôle `urbanwatt_app`, créé par `sql/init/05_role_applicatif.sql`. Le service `app` de `docker-compose.yaml` lui transmet l'adresse de la base (`DATABASE_URL`) et le mot de passe (`PGPASSWORD`) :

| Paramètre | Valeur |
|---|---|
| Hôte | `postgres` depuis un conteneur du même compose, `localhost` depuis ce PC |
| Port | `5432` |
| Base | `UrbanWatt` |
| Utilisateur | `urbanwatt_app` |
| Mot de passe | `APP_DB_PASSWORD` de `infra/.env` |

Ce rôle peut seulement lire ce que le portail affiche : les tables `stations` et `bornes`, les colonnes `id_borne` et `statut` des incidents, et les colonnes `id_borne`, `debut_session` et `energie_kwh` des sessions. Il n'a aucun accès aux clients, aux véhicules ni aux paiements. Une requête est interrompue au bout de 5 secondes, et le rôle est limité à 20 connexions simultanées. Les tests de ces droits sont décrits dans `docs/tests/strategie_et_resultats_tests.md` (scénario T06).
