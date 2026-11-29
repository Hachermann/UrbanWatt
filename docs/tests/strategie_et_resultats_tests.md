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

**Environnements.** Les résultats marqués **(S)** ont été obtenus les 27 et 29/11/2026 sur une simulation locale : PostgreSQL 16, avec les mêmes scripts `sql/init` et les mêmes CSV que le dépôt. Pour T06 et T09 à T11, le portail de `app/` tournait hors Docker (Uvicorn), avec la même organisation de fichiers que son image, connecté en `urbanwatt_app` avec authentification par mot de passe ; l'interface a été testée dans Chromium. Les autres ont été obtenus sur l'environnement Docker du projet. Avant le rendu, chaque scénario est à rejouer sur Docker, avec une capture rangée dans `docs/captures/`.

## 2. Scénarios

### T01 — Démarrage de l'environnement et connexion à la base

| | |
|---|---|
| **Étapes** | Dans `infra` : `docker compose up -d`, puis `docker compose ps`. Ouvrir http://localhost:5050, se connecter, ouvrir le serveur **UrbanWatt**. |
| **Attendu** | `UrbanWatt-Postgres` est `healthy`, pgAdmin répond, le serveur UrbanWatt se connecte et affiche les 9 tables du schéma `urbanwatt`. |
| **Obtenu** | Base et pgAdmin démarrés, connexion au serveur réussie après correction du champ Host (voir section 4). |
| **Statut** | Réussi |
| **Capture** | `docs/captures/T01_pgadmin_tables.png` |

### T02 — Cohérence des imports

| | |
|---|---|
| **Étapes** | Query Tool sur UrbanWatt, exécuter `sql/02_verifications.sql`. |
| **Attendu** | 24 contrôles au verdict `OK` : nombre de lignes des 9 tables, aucune référence orpheline, présence des 3 statuts de session. |
| **Obtenu** | 24 contrôles `OK` sur 24 **(S)**. |
| **Statut** | Réussi (à confirmer sur Docker) |
| **Capture** | `docs/captures/T02_verifications.png` |

### T03 — Exécution des requêtes d'analyse

| | |
|---|---|
| **Étapes** | Query Tool sur UrbanWatt, exécuter `sql/03_requetes.sql` en entier, puis quelques requêtes une à une. |
| **Attendu** | Le fichier s'exécute sans erreur. Q1 : 1 011 clients ; Q2 : 5 bornes ; Q6 : 70 sessions ; Q23 : `true`. |
| **Obtenu** | Exécution complète sans erreur ; Q1 : 1 011, Q2 : 5, Q6 : 70, Q23 : `true` **(S)**. |
| **Statut** | Réussi (à confirmer sur Docker) |
| **Capture** | Une capture par requête présentée, par exemple `docs/captures/T03_Q22.png` |

### T04 — Persistance après redémarrage

| | |
|---|---|
| **Étapes** | Noter le nombre de lignes de `sessions_recharge`. Dans `infra` : `docker compose down` (sans `-v`), puis `docker compose up -d`. Compter à nouveau. |
| **Attendu** | Les conteneurs redémarrent, les données sont intactes : 250 000 sessions avant et après. |
| **Obtenu** | — |
| **Statut** | À exécuter |
| **Capture** | `docs/captures/T04_persistance.png` |

### T05 — Sauvegarde et restauration

| | |
|---|---|
| **Étapes** | Procédure de `docs/demarches/sauvegarde_restauration.md` : sauvegarde de UrbanWatt au format Custom, restauration dans `urbanwatt_test`, comparaison des comptages des 9 tables. |
| **Attendu** | Restauration sans erreur, comptages identiques dans les deux bases. |
| **Obtenu** | Sauvegarde et restauration réalisées avec pgAdmin le 27/11/2026. Comptages identiques pour les 9 tables **(S)**. |
| **Statut** | Réussi |
| **Capture** | `sauvegardes/preuve_restauration.png` (comptages des deux bases côte à côte) |

### T06 — Sécurité : droits du rôle applicatif

Le portail se connecte avec le rôle `urbanwatt_app`, qui ne doit pouvoir lire que ce que le portail affiche : les stations, les bornes, deux colonnes des incidents (`id_borne`, `statut`) et trois colonnes des sessions (`id_borne`, `debut_session`, `energie_kwh`).

| | |
|---|---|
| **Étapes** | `docker exec -it UrbanWatt-Postgres psql -U urbanwatt_app -d UrbanWatt`, puis exécuter les requêtes ci-dessous. |
| **Attendu** | Lecture autorisée sur les tables et colonnes accordées. Lecture refusée pour les autres colonnes (description des incidents, véhicule d'une session) et pour les clients, véhicules et paiements. Modification, suppression et création de table refusées. |
| **Obtenu** | Voir le tableau ci-dessous **(S)**. |
| **Statut** | Réussi (à confirmer sur Docker) |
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
| **Obtenu** | `infra/.env` absent de `git ls-files` et ignoré par `infra/.gitignore:1`. Historique de `infra/.env` vide. `.env.example` ne contient que `changez-moi`. |
| **Statut** | Réussi |
| **Capture** | `docs/captures/T07_secrets.png` |

### T08 — Sécurité : base, pgAdmin et portail non exposés au réseau

| | |
|---|---|
| **Étapes** | `docker compose ps` : lire la colonne des ports. Depuis une autre machine du même réseau, tenter une connexion aux ports 5432, 5050 ou 8000 de ce PC. |
| **Attendu** | Ports publiés sur `127.0.0.1` uniquement. Connexion refusée depuis une autre machine. |
| **Obtenu** | Configuration validée par `docker compose config` : `host_ip: 127.0.0.1` pour les trois ports. Test depuis une autre machine : — |
| **Statut** | À exécuter |
| **Capture** | `docs/captures/T08_ports.png` |

### T09 — Portail : consultation des stations et des bornes

| | |
|---|---|
| **Étapes** | Ouvrir http://localhost:8000, puis cliquer sur une station. Appeler `GET /api/stations`, `GET /api/stations/1`, `GET /api/stations/1/bornes` et `GET /api/statistiques`. |
| **Attendu** | Indicateur « API en ligne », statistiques du réseau, liste des 120 stations regroupées par ville. Au clic : panneau de la station, ses statistiques et le tableau de ses bornes (code, puissance, connecteur, état, incidents ouverts, recharges, énergie, dernière recharge), adresse de la page en `?station=<id>`. |
| **Obtenu** | Indicateur « API en ligne », 120 stations affichées. Clic sur Amiens Est 3 : panneau et 5 bornes, adresse `/?station=62`. `GET /api/stations` : 200, 120 stations ; `GET /api/stations/1` : 200, ST-LIL ; `GET /api/stations/1/bornes` : 200, 5 bornes ; `GET /api/statistiques` : 200, 120 stations, 24 villes, 600 bornes **(S)**. |
| **Statut** | Réussi (à confirmer sur Docker) |
| **Capture** | `app/docs/captures/2-page-accueil.png`, `app/docs/captures/1-page-station.png` |

### T10 — Portail : réponse d'API pour une station inconnue

| | |
|---|---|
| **Étapes** | Appeler `GET /api/stations/99999/bornes`, `GET /api/stations/abc/bornes`, `GET /api/stations/0/bornes` et une route inexistante. Ouvrir `http://localhost:8000/?station=99999` et `?station=abc`. Arrêter la base (`docker compose stop postgres`), puis cliquer sur une station. |
| **Attendu** | 404 avec un message clair pour la station inexistante, 422 pour un identifiant invalide, 404 pour une route inconnue, 503 base arrêtée. Aucun détail technique (SQL, pile d'erreur) dans la réponse ; la page affiche un message compréhensible. |
| **Obtenu** | Voir le tableau ci-dessous **(S)**. Aucune réponse ne contient de détail technique ; la cause réelle n'apparaît que dans le journal du portail. |
| **Statut** | Réussi (à confirmer sur Docker) |
| **Capture** | `app/docs/captures/3-erreur-station-introuvable.png`, `4-erreur-base-indisponible.png`, `5-erreur-delai-depasse.png`, `6-erreur-api-injoignable.png` |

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
| **Obtenu** | API : 422, `Paramètre « id_station » invalide : doit être un nombre entier`. Page : « Requête invalide », code HTTP 422. Aucune requête SQL exécutée **(S)**. |
| **Statut** | Réussi (à confirmer sur Docker) |
| **Capture** | `docs/captures/T11_injection.png` |

## 3. Synthèse

| Scénario | Statut |
|---|---|
| T01 Démarrage et connexion | Réussi |
| T02 Cohérence des imports | Réussi (à confirmer sur Docker) |
| T03 Requêtes d'analyse | Réussi (à confirmer sur Docker) |
| T04 Persistance | À exécuter |
| T05 Sauvegarde et restauration | Réussi |
| T06 Sécurité : rôle applicatif | Réussi (à confirmer sur Docker) |
| T07 Sécurité : secrets hors Git | Réussi |
| T08 Sécurité : exposition réseau | À exécuter |
| T09 Portail : consultation | Réussi (à confirmer sur Docker) |
| T10 Portail : API inconnue | Réussi (à confirmer sur Docker) |
| T11 Sécurité : injection SQL | Réussi (à confirmer sur Docker) |

**Statut global : en cours de validation, aucun échec.** 9 scénarios réussis, dont 6 à confirmer sur Docker ; 2 scénarios à exécuter (T04, T08). Tous sont à rejouer sur l'environnement Docker avant le rendu, avec leurs captures.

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
| pgAdmin : « failed to resolve host 'UrbanWatt' » | Champ Host = `postgres` (nom du service Docker), voir `installation_pgadmin_postgres.md` |
| Base accessible à tout compte PostgreSQL, ports ouverts sur toutes les interfaces | Droit de connexion retiré à `PUBLIC`, ports limités à `127.0.0.1` |
| Portail : rôle `urbanwatt_api` créé à la main, autorisé à lire toutes les tables (clients et paiements compris), mot de passe par défaut écrit dans le code | Rôle `urbanwatt_app` créé au démarrage, limité aux tables et colonnes affichées ; mot de passe transmis par Docker (`PGPASSWORD`), retiré du code |
