# Captures d'écran

Preuves des scénarios de tests, prises le 29/11/2026 sur l'environnement Docker du projet (PostgreSQL 18, pgAdmin, portail). Chaque scénario est décrit, avec ses résultats, dans [`docs/tests/strategie_et_resultats_tests.md`](../tests/strategie_et_resultats_tests.md).

| Fichier | Scénario | Contenu |
|---|---|---|
| `T01_docker_compose_up.png` | T01 | `docker compose up -d --build` : image du portail construite, `UrbanWatt-Postgres` *Healthy*, portail et pgAdmin démarrés |
| `T01_pgadmin_tables.png` | T01 | pgAdmin : serveur UrbanWatt connecté, les 9 tables du schéma `urbanwatt` |
| `T02_verifications.png` | T02 | `sql/02_verifications.sql` : 24 contrôles, 24 `OK` |
| `T03_Q01.png` à `T03_Q31.png` | T03 | Une capture par requête de `sql/03_requetes.sql` : la requête et son résultat |
| `T04_persistance.png` | T04 | Nombre de lignes avant `docker compose down`, puis après `up -d` : données conservées |
| `T06_droits_role.png` | T06 | Connexion en `urbanwatt_app` : lectures accordées autorisées, lectures, modifications et créations interdites refusées |
| `T07_secrets.png` | T07 | `git ls-files infra` et `git check-ignore -v infra/.env` : le fichier des mots de passe n'est pas versionné |
| `T08_ports.png` | T08 | `docker compose ps` : ports publiés sur `127.0.0.1` uniquement |
| `T09_accueil.png` | T09 | Portail : page d'accueil, statistiques du réseau et liste des stations |
| `T09_station.png` | T09 | Portail : page d'une station (`?station=62`) |
| `T10_station_introuvable.png` | T10 | Portail : `?station=99999`, « Station introuvable », code 404 |
| `T11_injection.png` | T11 | Portail : `?station=1 OR 1=1`, « Requête invalide », code 422 |

Il n'y a pas de capture pour T05 ici : la preuve de restauration est dans [`sauvegardes/preuve_restauration.png`](../../sauvegardes/preuve_restauration.png).

Les captures du portail prises pendant son développement (page d'une station, messages d'erreur, affichage mobile, mode sombre) sont dans [`app/docs/captures/`](../../app/docs/captures/).
