# Stratégie de tests et compte rendu

Ce document décrit les scénarios de test du projet, leurs résultats attendus et obtenus, les risques techniques identifiés et les corrections appliquées.

## 1. Stratégie

Les tests couvrent les exigences du sujet :

- connexion à la base et cohérence des imports ;
- exécution des requêtes d'analyse ;
- persistance et restauration des données ;
- au moins deux contrôles de sécurité ;
- consultation du portail et gestion d'une réponse d'API inconnue ;
- résistance du portail à l'injection SQL.

Chaque scénario indique les étapes, le résultat attendu, le résultat obtenu et un statut : **Réussi**, **Échec**, **À exécuter** ou **Non applicable**.

**Environnements.** Les résultats marqués **(S)** ont été obtenus les 27 et 29/11/2026 sur une simulation locale : PostgreSQL 16, avec les mêmes scripts `sql/init` et les mêmes CSV que le dépôt. Pour T06 et T09 à T11, le portail de `app/` tournait hors Docker (Uvicorn), avec la même organisation de fichiers que son image, connecté en `urbanwatt_app` avec authentification par mot de passe ; l'interface a été testée dans Chromium. Les autres ont été obtenus sur l'environnement Docker du projet. Le 29/11/2026, chaque scénario a été rejoué sur Docker (PostgreSQL 18), avec une capture rangée dans `docs/captures/` ; les lignes « Docker, 29/11/2026 » de chaque scénario donnent ces résultats. Seuls les cas d'erreur de l'API listés dans T10 (codes 422, route inconnue, base arrêtée) n'ont été vérifiés qu'en simulation.

## 2. Scénarios

### T01 — Démarrage de l'environnement et connexion à la base

| | |
|---|---|
| **Étapes** | Dans `infra` : `docker compose up -d`, puis `docker compose ps`. Ouvrir http://localhost:5050, se connecter, ouvrir le serveur **UrbanWatt**. |
| **Attendu** | `UrbanWatt-Postgres` est `healthy`, pgAdmin répond, le serveur UrbanWatt se connecte et affiche les 9 tables du schéma `urbanwatt`. |
| **Obtenu** | Docker, 29/11/2026 : après `docker compose down -v` puis `docker compose up -d --build`, `UrbanWatt-Postgres` est *Healthy*, le portail et pgAdmin sont démarrés. Connexion au serveur UrbanWatt réussie, 9 tables dans le schéma `urbanwatt`. Le champ Host avait été corrigé à la première installation (section 5). |
| **Statut** | Réussi |
| **Capture** | `docs/captures/T01_docker_compose_up.png`, `docs/captures/T01_pgadmin_tables.png` |

### T02 — Cohérence des imports

| | |
|---|---|
| **Étapes** | Query Tool sur UrbanWatt, exécuter `sql/02_verifications.sql`. |
| **Attendu** | 24 contrôles au verdict `OK` : nombre de lignes des 9 tables, aucune référence orpheline, présence des 3 statuts de session. |
| **Obtenu** | 24 contrôles `OK` sur 24 **(S)**.<br>Docker, 29/11/2026 : 24 contrôles `OK` sur 24. Les 9 tables ont le nombre de lignes annoncé, les 8 clés étrangères sont déclarées, aucune référence orpheline, aucune session avec plus d'un paiement ; sessions terminées : 217 300, interrompues : 20 241, annulées : 12 459 (total 250 000). |
| **Statut** | Réussi |
| **Capture** | `docs/captures/T02_verifications.png` |

### T03 — Exécution des requêtes d'analyse

| | |
|---|---|
| **Étapes** | Query Tool sur UrbanWatt, exécuter `sql/03_requetes.sql` en entier, puis quelques requêtes une à une. |
| **Attendu** | Le fichier s'exécute sans erreur. Q1 : 1 011 clients ; Q2 : 5 bornes ; Q6 : 70 sessions ; Q23 : `true`. |
| **Obtenu** | Exécution complète sans erreur ; Q1 : 1 011, Q2 : 5, Q6 : 70, Q23 : `true` **(S)**.<br>Docker, 29/11/2026 : Q1 à Q20 exécutées une à une. Les 20 nombres de lignes sont identiques à ceux de `docs/demarches/documentation_requetes_urbanwatt.md`, de même que les valeurs de contrôle : Q12, session 1285 à 60,87 kWh ; Q15, 121 lignes dont un ex aequo ; Q19, 0 client ; Q20, Emma Fontaine première avec 2 809,26 kWh. Q21 à Q30 : résultats identiques à la documentation, par exemple Q23 : `true`, Q25 : 0 borne, Q30 : BR-LIL-00312 à 12,15 %.<br>Q31 : 99 463 lignes au lieu des 99 465 documentées. Cause : la requête n'était pas déterministe (37 véhicules ont deux sessions commencées à la même minute, et `LAG` prenait l'une ou l'autre). Correction : `id_session` ajouté au tri de la fenêtre ; la requête corrigée, relancée sur Docker, renvoie 99 463 lignes (section 5). |
| **Statut** | Réussi |
| **Capture** | `docs/captures/T03_Q01.png` à `T03_Q31.png`, une par requête |

### T04 — Persistance après redémarrage

| | |
|---|---|
| **Étapes** | Noter le nombre de lignes de `sessions_recharge`. Dans `infra` : `docker compose down` (sans `-v`), puis `docker compose up -d`. Compter à nouveau. |
| **Attendu** | Les conteneurs redémarrent, les données sont intactes : 250 000 sessions avant et après. |
| **Obtenu** | Docker, 29/11/2026 : `docker compose down` (sans `-v`) supprime les 3 conteneurs et le réseau, pas les volumes. Après `docker compose up -d`, les 9 tables ont le même nombre de lignes qu'avant, dont 250 000 sessions. La base `Urbanwatt_test`, créée à la main dans pgAdmin et non par les scripts d'initialisation, est toujours présente : les données viennent bien du volume, pas d'un nouvel import. |
| **Statut** | Réussi |
| **Capture** | `docs/captures/T04_persistance.png` |

### T05 — Sauvegarde et restauration

| | |
|---|---|
| **Étapes** | Procédure de `docs/demarches/sauvegarde_restauration.md` : sauvegarde de la base UrbanWatt (et non du schéma) au format Custom, restauration dans `urbanwatt_test`, comparaison des comptages des 9 tables, puis du nombre d'index et de contraintes. |
| **Attendu** | Restauration sans erreur ; mêmes comptages, même nombre d'index et de contraintes dans les deux bases. |
| **Obtenu** | Sauvegarde et restauration réalisées avec pgAdmin le 27/11/2026. Comptages identiques pour les 9 tables **(S)**.<br>Docker, 29/11/2026 : sauvegarde lancée depuis le schéma `urbanwatt` au lieu de la base. Comptages identiques, mais la restauration signale une erreur et la base de test n'a pas la contrainte d'exclusion `excl_sessions_borne_occupee` (20 index au lieu de 21). Cause et correction : section 5.<br>Docker, 29/11/2026, rejoué avec une sauvegarde de la base : restauration sans erreur, comptages identiques pour les 9 tables, 21 index et 47 contraintes dans les deux bases. |
| **Statut** | Réussi |
| **Capture** | `sauvegardes/preuve_restauration.png` (comptages et structure des deux bases côte à côte) |

### T06 — Sécurité : droits du rôle applicatif

Le portail se connecte avec le rôle `urbanwatt_app`, qui ne doit pouvoir lire que ce que le portail affiche : les stations, les bornes, deux colonnes des incidents (`id_borne`, `statut`) et trois colonnes des sessions (`id_borne`, `debut_session`, `energie_kwh`).

| | |
|---|---|
| **Étapes** | `docker exec -it UrbanWatt-Postgres psql -U urbanwatt_app -d UrbanWatt`, puis exécuter les requêtes ci-dessous. |
| **Attendu** | Lecture autorisée sur les tables et colonnes accordées. Lecture refusée pour les autres colonnes (description des incidents, véhicule d'une session) et pour les clients, véhicules et paiements. Modification, suppression et création de table refusées. |
| **Obtenu** | Voir le tableau ci-dessous **(S)**.<br>Docker, 29/11/2026 : mêmes résultats. Connecté en `urbanwatt_app`, les lectures accordées renvoient 120 stations, 600 bornes, 1 036 incidents ouverts et 559 sessions pour 12 005,48 kWh ; les 8 requêtes interdites sont refusées ; `statement_timeout` vaut `5s`. |
| **Statut** | Réussi |
| **Capture** | `docs/captures/T06_droits_role.png` |

| Requête | Attendu | Obtenu (S) |
|---|---|---|
| `SELECT count(*) FROM stations;` | Autorisé | `120` |
| `SELECT count(*) FROM bornes;` | Autorisé | `600` |
| `SELECT count(*) FROM incidents WHERE statut = 'ouvert';` | Autorisé | `1036` |
| `SELECT count(*), sum(energie_kwh) FROM sessions_recharge WHERE id_borne = 1;` | Autorisé | `559 \| 12005.48` |
| `SELECT description FROM incidents LIMIT 1;` | Refusé | `permission denied for table incidents` |
| `SELECT id_vehicule FROM sessions_recharge LIMIT 1;` | Refusé | `permission denied for table sessions_recharge` |
| `SELECT * FROM sessions_recharge LIMIT 1;` | Refusé | `permission denied for table sessions_recharge` |
| `SELECT count(*) FROM clients;` | Refusé | `permission denied for table clients` |
| `SELECT count(*) FROM vehicules;` | Refusé | `permission denied for table vehicules` |
| `SELECT count(*) FROM paiements;` | Refusé | `permission denied for table paiements` |
| `DELETE FROM stations WHERE id_station = 1;` | Refusé | `permission denied for table stations` |
| `UPDATE bornes SET etat = 'hors_service' WHERE id_borne = 1;` | Refusé | `permission denied for table bornes` |
| `CREATE TABLE urbanwatt.pirate (x int);` | Refusé | `permission denied for schema urbanwatt` |
| `DROP TABLE stations;` | Refusé | `must be owner of table stations` |
| `SHOW statement_timeout;` | `5s` | `5s` |

Contrôle complémentaire : un autre compte PostgreSQL sans droit explicite ne peut pas se connecter à la base. Obtenu **(S)** : `permission denied for database "UrbanWatt"`.

### T07 — Sécurité : secrets hors du dépôt Git

| | |
|---|---|
| **Étapes** | À la racine du dépôt : `git ls-files infra`, `git check-ignore -v infra/.env`, `git log --all --oneline -- infra/.env`. Ouvrir `infra/.env.example`. |
| **Attendu** | `infra/.env` n'est pas suivi par Git et ne l'a jamais été ; il est ignoré par `infra/.gitignore`. `.env.example` ne contient que des valeurs d'exemple. |
| **Obtenu** | 29/11/2026 : `git ls-files infra` liste `.env.example`, `.gitignore`, `docker-compose.yaml` et `pgadmin/servers.json`, mais pas `.env` ; `git check-ignore -v infra/.env` renvoie `infra/.gitignore:1:.env`. `git log --all -- infra/.env` ne renvoie aucun commit : le fichier n'a jamais été versionné. Les trois mots de passe de `.env.example` valent `changez-moi` ou `changez-moi-aussi`. |
| **Statut** | Réussi |
| **Capture** | `docs/captures/T07_secrets.png` |

### T08 — Sécurité : base, pgAdmin et portail non exposés au réseau

| | |
|---|---|
| **Étapes** | `docker compose ps` : lire la colonne des ports. Depuis une autre machine du même réseau, tenter une connexion aux ports 5432, 5050 ou 8000 de ce PC. |
| **Attendu** | Ports publiés sur `127.0.0.1` uniquement. Connexion refusée depuis une autre machine. |
| **Obtenu** | Docker, 29/11/2026 : `docker compose ps` affiche `127.0.0.1:5432->5432/tcp`, `127.0.0.1:5050->80/tcp` et `127.0.0.1:8000->8000/tcp`. Les trois ports n'écoutent que sur le PC lui-même ; la base et le portail sont *healthy*. Test depuis une autre machine : non réalisé. |
| **Statut** | Réussi (test depuis une autre machine non réalisé) |
| **Capture** | `docs/captures/T08_ports.png` |

### T09 — Portail : consultation des stations et des bornes

| | |
|---|---|
| **Étapes** | Ouvrir http://localhost:8000, puis cliquer sur une station. Appeler `GET /api/stations`, `GET /api/stations/1`, `GET /api/stations/1/bornes` et `GET /api/statistiques`. |
| **Attendu** | Indicateur « API en ligne », statistiques du réseau, liste des 120 stations regroupées par ville. Au clic : panneau de la station, ses statistiques et le tableau de ses bornes (code, puissance, connecteur, état, incidents ouverts, recharges, énergie, dernière recharge), adresse de la page en `?station=<id>`. |
| **Obtenu** | Indicateur « API en ligne », 120 stations affichées. Clic sur Amiens Est 3 : panneau et 5 bornes, adresse `/?station=62`. `GET /api/stations` : 200, 120 stations ; `GET /api/stations/1` : 200, ST-LIL ; `GET /api/stations/1/bornes` : 200, 5 bornes ; `GET /api/statistiques` : 200, 120 stations, 24 villes, 600 bornes **(S)**.<br>Docker, 29/11/2026 : page d'accueil conforme. Indicateur « API en ligne » ; 120 stations dans 24 villes, 600 bornes (353 CCS, 247 Type 2), 61,6 MW installés, 1 036 incidents ouverts ; 557 bornes disponibles, 33 en maintenance, 10 hors service ; liste regroupée par ville. Ces chiffres sont identiques à ceux de la base (T02, T06). Clic sur Amiens Est 3 : adresse `/?station=62`, panneau de la station (ST-AMI-003, 5 bornes, 236 kW, 2 CCS et 3 Type 2, 1 580 recharges, 32,4 MWh, 8 incidents ouverts). |
| **Statut** | Réussi |
| **Capture** | `docs/captures/T09_accueil.png`, `docs/captures/T09_station.png` (Docker) ; `app/docs/captures/2-page-accueil.png`, `app/docs/captures/1-page-station.png` (simulation) |

### T10 — Portail : réponse d'API pour une station inconnue

| | |
|---|---|
| **Étapes** | Appeler `GET /api/stations/99999/bornes`, `GET /api/stations/abc/bornes`, `GET /api/stations/0/bornes` et une route inexistante. Ouvrir `http://localhost:8000/?station=99999` et `?station=abc`. Arrêter la base (`docker compose stop postgres`), puis cliquer sur une station. |
| **Attendu** | 404 avec un message clair pour la station inexistante, 422 pour un identifiant invalide, 404 pour une route inconnue, 503 base arrêtée. Aucun détail technique (SQL, pile d'erreur) dans la réponse ; la page affiche un message compréhensible. |
| **Obtenu** | Voir le tableau ci-dessous **(S)**. Aucune réponse ne contient de détail technique ; la cause réelle n'apparaît que dans le journal du portail.<br>Docker, 29/11/2026 : page `?station=99999` conforme, « Station introuvable », code HTTP 404, bouton « Revenir à la liste ». Les autres lignes du tableau ont été validées en simulation. |
| **Statut** | Réussi |
| **Capture** | `docs/captures/T10_station_introuvable.png` (Docker) ; `app/docs/captures/3-erreur-station-introuvable.png`, `4-erreur-base-indisponible.png`, `5-erreur-delai-depasse.png`, `6-erreur-api-injoignable.png` |

| Appel | Code | Message obtenu (S) |
|---|---|---|
| `GET /api/stations/99999/bornes` | 404 | `Station 99999 introuvable` |
| `GET /api/stations/abc/bornes` | 422 | `Paramètre « id_station » invalide : doit être un nombre entier` |
| `GET /api/stations/0/bornes` | 422 | `Paramètre « id_station » invalide : doit être supérieur ou égal à 1` |
| `GET /api/inconnu` | 404 | `Route /api/inconnu inconnue` |
| Base arrêtée ou mot de passe refusé | 503 | `Base de données indisponible` |
| Page `?station=99999` | — | « Station introuvable », code HTTP 404, bouton « Revenir à la liste », sans bouton Réessayer |
| Page `?station=abc` | — | « Requête invalide », avec le message de l'API |

### T11 — Sécurité : injection SQL par le portail

Toutes les requêtes du portail sont paramétrées (`%(id)s`) : une valeur envoyée par l'utilisateur ne peut pas modifier la requête SQL. L'identifiant de station est en plus validé avant d'atteindre la base.

| | |
|---|---|
| **Étapes** | Appeler `GET /api/stations/1' OR 1=1--/bornes`. Ouvrir `http://localhost:8000/?station=1 OR 1=1`. |
| **Attendu** | Requête refusée avant la base, aucune donnée renvoyée, pas d'erreur SQL. |
| **Obtenu** | API : 422, `Paramètre « id_station » invalide : doit être un nombre entier`. Page : « Requête invalide », code HTTP 422. Aucune requête SQL exécutée **(S)**.<br>Docker, 29/11/2026 : page `/?station=1 OR 1=1` (encodée `1%20OR%201=1` par le navigateur) : « Requête invalide », `Paramètre « id_station » invalide : doit être un nombre entier`, code HTTP 422 ; aucune donnée affichée. |
| **Statut** | Réussi |
| **Capture** | `docs/captures/T11_injection.png` |

## 3. Synthèse

| Scénario | Statut |
|---|---|
| T01 Démarrage et connexion | Réussi |
| T02 Cohérence des imports | Réussi |
| T03 Requêtes d'analyse | Réussi |
| T04 Persistance | Réussi |
| T05 Sauvegarde et restauration | Réussi |
| T06 Sécurité : rôle applicatif | Réussi |
| T07 Sécurité : secrets hors Git | Réussi |
| T08 Sécurité : exposition réseau | Réussi |
| T09 Portail : consultation | Réussi |
| T10 Portail : API inconnue | Réussi |
| T11 Sécurité : injection SQL | Réussi |

**Statut global : Réussite.** Les 11 scénarios sont réussis et validés sur l'environnement Docker du projet le 29/11/2026, avec leurs captures dans `docs/captures/` (preuve de restauration : `sauvegardes/preuve_restauration.png`). Aucun échec. Le premier essai de T05 avait révélé une erreur de procédure, corrigée (section 5).

## 4. Risques techniques et mesures de limitation

| Risque | Conséquence | Mesure de limitation |
|---|---|---|
| Image PostgreSQL en `latest` : passage automatique à une nouvelle version majeure | La base ne retrouve plus ses données dans le volume existant | **Appliquée** : image figée sur `postgres:18`, la version majeure utilisée (18.6 au 27/11/2026). Les correctifs 18.x restent appliqués. Sauvegarde avant tout changement de version majeure |
| Perte des données : `docker compose down -v`, suppression du volume, panne disque | Base vide au redémarrage | Sauvegardes `pg_dump` régulières, stockées hors du conteneur ; restauration testée (T05) ; base reconstructible à tout moment depuis les CSV |
| Fuite d'un mot de passe : commit de `.env`, mot de passe faible | Accès complet à la base | `.env` ignoré par Git, `.env.example` sans secret, trois mots de passe distincts ; le portail utilise un rôle sans droit d'écriture (T06, T07) |
| Image pgAdmin en `latest` | Une nouvelle version de pgAdmin peut changer l'interface ou la configuration | Risque faible : pgAdmin ne contient aucune donnée de la base. À figer de la même façon si besoin (version visible dans **Help** > **About**) |
| Base ou pgAdmin accessibles depuis le réseau local (Wi-Fi de l'école) | Tentatives de connexion depuis une autre machine | Ports publiés uniquement sur `127.0.0.1` (T08) |
| Données incohérentes : anomalies existantes, nouvelles saisies erronées | Résultats d'analyse faussés | Contraintes `CHECK`, `UNIQUE` et d'exclusion ; script de contrôle `sql/check_integrite_donnees.sql` à relancer régulièrement |
| Requête trop lourde envoyée par le portail | Base ralentie pour tous les utilisateurs | Rôle applicatif limité à 5 secondes par requête et 20 connexions ; index sur les recherches fréquentes |

## 5. Corrections appliquées

| Problème constaté | Correction |
|---|---|
| Q1 regroupait les clients par prénom et nom : les homonymes étaient fusionnés (683 lignes au lieu de 1 011) | Identifiant du client ajouté au `DISTINCT` |
| Q2 utilisait `LIKE 'ST-TOU%'` : 30 bornes de 6 stations au lieu des 5 bornes de ST-TOU | Égalité stricte `= 'ST-TOU'` |
| Q6 n'avait pas de tri, et un point-virgule manquant empêchait d'exécuter le fichier de requêtes en entier | `ORDER BY` sur la date et point-virgule ajoutés |
| Schéma nommé `"Urbanwatt"` ou `urbanwatt` selon les scripts | Nom unique `urbanwatt`, schéma par défaut de la base |
| Import : chemins relatifs, ordre d'exécution des scripts, compteurs d'identifiants | Voir `docs/demarches/ajout_tables_et_données.md`, section 3 |
| Montants et énergies en `decimal` sans précision | `numeric` à 2 décimales ; résultats des 31 requêtes identiques |
| MCD : RÉGLER en 0,n alors que la base interdit deux paiements pour une session | Cardinalité corrigée en 0,1 |
| Schéma physique (`MLD_Database.png`) exporté de dbdiagram avant les changements de types et de contraintes : types `decimal`, table nommée `incident`, lien paiement-session affiché en plusieurs-à-un | Image régénérée le 29/11/2026 à partir du schéma créé par les scripts : types `numeric`, 9 tables, clés et contraintes d'unicité, un paiement au plus par session ; source Mermaid dans `MCD_Database.md` |
| pgAdmin : « failed to resolve host 'UrbanWatt' » | Champ Host = `postgres` (nom du service Docker), voir `installation_pgadmin_postgres.md` |
| Base accessible à tout compte PostgreSQL, ports ouverts sur toutes les interfaces | Droit de connexion retiré à `PUBLIC`, ports limités à `127.0.0.1` |
| Portail : rôle `urbanwatt_api` créé à la main, autorisé à lire toutes les tables (clients et paiements compris), mot de passe par défaut écrit dans le code | Rôle `urbanwatt_app` créé au démarrage, limité aux tables et colonnes affichées ; mot de passe transmis par Docker (`PGPASSWORD`), retiré du code |
| Q31 : 99 465 lignes à la rédaction, 99 463 sur Docker, avec les mêmes données. La fenêtre de `LAG` était triée sur `debut_session` seul, et 37 véhicules ont deux sessions terminées commencées à la même minute | `id_session` ajouté comme second critère de tri : résultat déterministe, 99 463 lignes |
| Restauration : la sauvegarde lancée depuis le schéma `urbanwatt` ne contient pas l'extension `btree_gist` ; la contrainte d'exclusion des sessions n'est pas recréée, alors que les comptages sont identiques | Procédure précisée : sauvegarde depuis la base ; la vérification compare aussi le nombre d'index et de contraintes (`docs/demarches/sauvegarde_restauration.md`) |
