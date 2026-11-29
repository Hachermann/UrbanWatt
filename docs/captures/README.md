# Captures d'écran

Le sujet demande des captures de la base alimentée, d'un résultat vérifiable pour chaque requête et de la page du portail qui fonctionne. Rangez-les dans ce dossier, avec les noms ci-dessous, pour que le rapport de tests (`docs/tests/strategie_et_resultats_tests.md`) puisse y renvoyer.

| Fichier | Contenu |
|---|---|
| `T01_docker_compose_up.png` | `docker compose up -d --build` : image du portail construite, `UrbanWatt-Postgres` *Healthy*, portail et pgAdmin démarrés |
| `T01_pgadmin_tables.png` | pgAdmin : serveur UrbanWatt connecté, les 9 tables du schéma `urbanwatt` |
| `T02_verifications.png` | Résultat de `sql/02_verifications.sql` : 24 contrôles `OK` |
| `T03_Qxx.png` | Une capture par requête présentée : la requête et son résultat (par exemple `T03_Q22.png`) |
| `T04_persistance.png` | Nombre de sessions avant et après `docker compose down` puis `up -d` |
| `T06_droits_role.png` | Connexion en `urbanwatt_app` : lecture autorisée sur les tables et colonnes accordées, lecture des clients et modification refusées |
| `T07_secrets.png` | `git ls-files infra` et `git check-ignore -v infra/.env` |
| `T08_ports.png` | `docker compose ps` : ports publiés sur `127.0.0.1` |
| `T09_accueil.png` | Portail sur Docker : page d'accueil, statistiques du réseau et liste des stations |
| `T09_station.png` | Portail sur Docker : page d'une station et tableau de ses bornes, adresse `?station=<id>` visible |
| `T10_station_introuvable.png` | Portail sur Docker : `?station=99999`, message « Station introuvable » |
| `T11_injection.png` | Portail : `?station=1 OR 1=1`, message « Requête invalide », code 422 |

Les captures du portail (T09 et T10 : page d'accueil, page d'une station, station introuvable, base indisponible, délai dépassé, API injoignable, mobile, mode sombre) sont déjà dans `app/docs/captures/`.

La preuve de restauration se range dans `sauvegardes/preuve_restauration.png`.
