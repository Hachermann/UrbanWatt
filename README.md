# UrbanWatt

Base de données de supervision d'un réseau de stations de recharge pour véhicules électriques : stations et bornes, clients et véhicules, sessions de recharge et paiements, incidents et interventions.

Projet transversal « Conception, administration et exploitation d'une plateforme de recharge électrique ». La base PostgreSQL, pgAdmin et le portail web se lancent avec Docker, et la base est créée et remplie automatiquement à partir des 9 fichiers CSV fournis (données fictives).

## Équipe

| Membre | Compte GitHub | Contributions principales |
|---|---|---|
| Pierre Paquet-Deom | `seth` | MCD et MLD, création des tables, import des CSV, index, contraintes et contrôle d'intégrité, portail web,  |
| Alexis Alzaga | `Hachermann` | Requêtes SQL et leur documentation, environnement Docker, sécurité, sauvegarde et restauration |

Le rapport et la soutenance sont préparés ensemble. Le détail des tâches, des responsables et de leur avancement est dans [`docs/repartition_taches.md`](docs/repartition_taches.md).

## Démarrage rapide

Prérequis : Docker Desktop installé et démarré.

```powershell
cd infra
copy .env.example .env      # puis remplacer les trois mots de passe dans .env
docker compose up -d --build
```

Au premier démarrage, la base est créée et remplie en une à deux minutes. Ensuite :

| Service | Adresse | Identifiants |
|---|---|---|
| Portail web | http://localhost:8000 | Aucun (consultation) |
| pgAdmin | http://localhost:5050 | `PGADMIN_EMAIL` et `PGADMIN_PASSWORD` de `infra/.env` |
| PostgreSQL | `localhost:5432`, base `UrbanWatt` | `POSTGRES_USER` et `POSTGRES_PASSWORD` de `infra/.env` |

Dans pgAdmin, le serveur **UrbanWatt** est déjà enregistré. Les requêtes s'exécutent directement dans le Query Tool, sans préfixe de schéma.

Procédure complète, problèmes connus et solutions : [`docs/demarches/installation_pgadmin_postgres.md`](docs/demarches/installation_pgadmin_postgres.md).

## Arborescence

```
UrbanWatt/
├── README.md                       Ce fichier
├── app/                            Portail web (voir app/README.md)
│   ├── app/                        API FastAPI : routes, accès à la base, erreurs, sécurité
│   ├── static/                     Page web : HTML, CSS, JavaScript, police, pictogrammes
│   ├── docs/captures/              Captures de la page et des messages d'erreur
│   ├── requirements.txt            Dépendances Python
│   └── Dockerfile                  Image du portail
├── docs/
│   ├── besoin_et_regles_de_gestion.md   Besoin, règles de gestion, normalisation
│   ├── repartition_taches.md            Plan et répartition des tâches
│   ├── Schema_DB/
│   │   ├── MCD_Database.md              MCD (schéma et cardinalités justifiées) et MLD
│   │   ├── MCD_Database.png             Image du MCD
│   │   ├── MLD_Database.png             Image du schéma physique (tables, types, clés)
│   │   └── dictionnaire_donnees.md      Type et signification de chaque colonne
│   ├── demarches/
│   │   ├── installation_pgadmin_postgres.md   Lancement avec Docker
│   │   ├── ajout_tables_et_données.md         Import, erreurs et anomalies
│   │   ├── creation_index.md                  Index et justification
│   │   ├── documentation_requetes_urbanwatt.md  Explication des 31 requêtes
│   │   └── sauvegarde_restauration.md         Sauvegarde et restauration
│   ├── tests/
│   │   └── strategie_et_resultats_tests.md    Scénarios, résultats, risques
│   └── captures/                   Captures des tests sur Docker (voir captures/README.md)
├── infra/
│   ├── docker-compose.yaml         PostgreSQL + pgAdmin + portail
│   ├── .env.example                Modèle de configuration, sans secret
│   └── pgadmin/servers.json        Serveur pré-enregistré dans pgAdmin
├── sauvegardes/
│   ├── README.md                   Procédure et résultat de la restauration
│   └── preuve_restauration.png     Capture des comptages des deux bases
└── sql/
    ├── init/                       Exécutés automatiquement au premier démarrage
    │   ├── 01_UrbanWatt.sql             Schéma : tables, clés primaires et étrangères
    │   ├── 02_charger_csv_postgresql.sql  Import des 9 CSV
    │   ├── 03_index.sql                 Index
    │   ├── 04_contrainte_integrite.sql  Contraintes CHECK, UNIQUE, exclusion
    │   └── 05_role_applicatif.sql       Rôle urbanwatt_app aux droits minimaux
    ├── data/                       Les 9 fichiers CSV fournis
    ├── 02_verifications.sql        Contrôles après import
    ├── 03_requetes.sql             Les 31 requêtes d'analyse
    └── check_integrite_donnees.sql Contrôle détaillé des règles métier
```

## Correspondance avec les livrables du sujet

| Livrable demandé | Emplacement |
|---|---|
| Schéma `sql/01_schema.sql` | `sql/init/01_UrbanWatt.sql` (et `04_contrainte_integrite.sql` pour les contraintes `CHECK`) |
| Procédure d'import | `sql/init/02_charger_csv_postgresql.sql` ; erreurs et traitement dans `docs/demarches/ajout_tables_et_données.md` |
| Vérifications `sql/02_verifications.sql` | `sql/02_verifications.sql`, complété par `sql/check_integrite_donnees.sql` |
| Requêtes `sql/03_requetes.sql` | `sql/03_requetes.sql` ; explications dans `docs/demarches/documentation_requetes_urbanwatt.md` |
| Au moins deux index justifiés | `sql/init/03_index.sql` ; justification dans `docs/demarches/creation_index.md` |
| Rôle applicatif aux droits minimaux | `sql/init/05_role_applicatif.sql` |
| MCD, MLD, dictionnaire, règles de gestion | `docs/Schema_DB/` et `docs/besoin_et_regles_de_gestion.md` |
| Docker Compose et exemple de variables | `infra/docker-compose.yaml`, `infra/.env.example` |
| Procédure de sauvegarde et preuve de restauration | `docs/demarches/sauvegarde_restauration.md`, `sauvegardes/README.md`, `sauvegardes/preuve_restauration.png` |
| Stratégie de tests, résultats, risques | `docs/tests/strategie_et_resultats_tests.md` ; captures dans `docs/captures/` |
| Plan de tâches | `docs/repartition_taches.md` |
| Portail web : API et page | `app/` ; démarrage, routes, erreurs et sécurité dans `app/README.md` |

## Requêtes SQL

Les 31 requêtes du catalogue sont traitées dans `sql/03_requetes.sql` : les questions 1 à 15 (obligatoires), 16 à 24 (5 au minimum demandées) et 25 à 31 (approfondissement). Chaque requête est numérotée et précédée de son énoncé. Les 31 ont été exécutées sur Docker, avec une capture par requête dans `docs/captures/`.

## Tests

Les 11 scénarios de tests (démarrage, imports, requêtes, persistance, restauration, sécurité, portail) ont été exécutés le 29/11/2026 sur l'environnement Docker. Statut global : **Réussite**. Détail, risques et corrections : [`docs/tests/strategie_et_resultats_tests.md`](docs/tests/strategie_et_resultats_tests.md).

## Sécurité

- **Secrets hors du dépôt** : les mots de passe sont dans `infra/.env`, ignoré par Git. `infra/.env.example` ne contient que des valeurs d'exemple.
- **Rôle applicatif** : le portail utilise `urbanwatt_app`, qui ne peut que lire ce qu'il affiche : les stations, les bornes, et quelques colonnes des incidents et des sessions. Il n'a aucun accès aux clients, aux véhicules ni aux paiements. Ses requêtes sont limitées à 5 secondes et 20 connexions simultanées.
- **Accès à la base** : seuls `postgres` et `urbanwatt_app` peuvent se connecter à la base `UrbanWatt`.
- **Portail** : requêtes SQL paramétrées, paramètres validés, transactions en lecture seule, messages d'erreur sans détail technique, texte inséré sans interprétation dans la page, en-têtes de sécurité, aucun mot de passe dans le code, conteneur sans droits root.
- **Exposition réseau** : PostgreSQL, pgAdmin et le portail n'écoutent que sur `127.0.0.1`, et sont donc injoignables depuis une autre machine.
- **Intégrité** : clés étrangères, contraintes `CHECK`, `UNIQUE` et d'exclusion, et scripts de contrôle.
- **Sauvegardes** : procédure `pg_dump` testée. Les fichiers de sauvegarde ne sont jamais commités.
