# UrbanWatt : API et interface web

Application qui affiche les **stations de recharge** du réseau UrbanWatt puis les **bornes** de la station choisie. Elle est construite sur la base PostgreSQL `UrbanWatt` (schéma `urbanwatt`).

- **API :** Python + FastAPI, reliée à PostgreSQL par psycopg, avec des requêtes SQL paramétrées.
- **Interface :** une page HTML/CSS/JavaScript sans framework, servie par l'API.
- **Bonus :** statistiques du réseau, de chaque station et de chaque borne.
- **Lancement :** avec le reste du projet, par Docker Compose (`infra/docker-compose.yaml`).

![Page fonctionnelle : la station Lille République et ses bornes](docs/captures/1-page-station.png)

---

## Sommaire

1. [Correspondance avec le sujet](#1-correspondance-avec-le-sujet)
2. [Prérequis](#2-prérequis)
3. [Procédure de démarrage](#3-procédure-de-démarrage)
4. [Utilisation](#4-utilisation)
5. [Référence de l'API](#5-référence-de-lapi)
6. [Gestion des erreurs](#6-gestion-des-erreurs)
7. [Sécurité](#7-sécurité)
8. [Structure du projet](#8-structure-du-projet)
9. [Dépannage](#9-dépannage)

---

## 1. Correspondance avec le sujet

| Exigence du sujet | Réalisation |
|---|---|
| Choisir Flask, FastAPI, Express ou équivalent | FastAPI (`app/main.py`) |
| API reliée à PostgreSQL | Pool de connexions psycopg 3 (`app/db.py`) |
| Exposer `GET /api/stations` | `app/routers/stations.py` |
| Exposer `GET /api/stations/{id}/bornes` | `app/routers/stations.py` |
| Page web affichant les stations puis les bornes | `static/index.html` + `static/js/app.js` |
| Gestion et affichage clair des erreurs réseau et station | `static/js/api.js` + gestionnaires d'erreurs de `app/main.py` (voir [§ 6](#6-gestion-des-erreurs)) |
| Bonus : statistiques | `GET /api/statistiques`, `GET /api/stations/{id}` et statistiques par borne |
| Requêtes paramétrées obligatoires | Toutes les requêtes utilisent `%(nom)s` : aucune valeur n'est concaténée dans le SQL |
| Code complet et structuré | Voir [§ 8](#8-structure-du-projet) |
| Instructions de démarrage | Voir [§ 3](#3-procédure-de-démarrage) |
| Capture de la page fonctionnelle | `docs/captures/` |

---

## 2. Prérequis

- **Docker Desktop**, démarré.
- Le fichier `infra/.env` du projet, créé à partir de `infra/.env.example` (voir `docs/demarches/installation_pgadmin_postgres.md`). Il contient notamment `APP_DB_PASSWORD`, le mot de passe du rôle utilisé par le portail.
- Pour un lancement sans Docker uniquement : **Python 3.10 ou plus récent**.

---

## 3. Procédure de démarrage

### Avec Docker Compose (méthode normale)

Le portail est le service `app` de `infra/docker-compose.yaml`. Il démarre avec la base et pgAdmin, depuis le dossier `infra` du projet :

```powershell
cd infra
docker compose up -d --build
```

`--build` construit l'image du portail (`app/Dockerfile`). Il est nécessaire au premier lancement et après chaque modification du code.

Ce qui se passe au démarrage :

1. PostgreSQL crée la base, charge les CSV et crée le rôle `urbanwatt_app` (`sql/init/05_role_applicatif.sql`), avec le mot de passe `APP_DB_PASSWORD` de `infra/.env`.
2. Le portail attend que la base soit prête, puis s'y connecte avec ce rôle. Le compose lui transmet l'adresse de la base (`DATABASE_URL`) et le mot de passe (`PGPASSWORD`) : aucun fichier `.env` n'est nécessaire dans `app/`.
3. `docker compose ps` affiche `urbanwatt-app` à l'état `healthy` quand `/api/sante` répond.

| Adresse | Contenu |
|---|---|
| http://localhost:8000 | Interface web |
| http://localhost:8000/docs | Documentation interactive de l'API (Swagger), pour tester chaque endpoint |
| http://localhost:8000/api/sante | Vérification rapide : `{"api":"ok","base_de_donnees":"ok"}` |

Après une modification du code du portail seul : `docker compose up -d --build app`.

### Sans Docker (développement)

Pour modifier le code et le voir recharger automatiquement, on peut lancer le portail directement sur le PC. La base doit tourner avec Docker Compose, et le portail du compose doit être arrêté pour libérer le port 8000 : `docker compose stop app`, depuis `infra`.

Dans le dossier `app` :

**Windows (PowerShell)**
```powershell
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```
> Si PowerShell refuse d'activer l'environnement (« l'exécution de scripts est désactivée »), lancer d'abord `Set-ExecutionPolicy -Scope Process Bypass`, puis relancer l'activation.

**macOS / Linux**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Dans `app/.env`, remplacer `MotDePasse` par la valeur de `APP_DB_PASSWORD` de `infra/.env` :

```
DATABASE_URL=postgresql://urbanwatt_app:MotDePasse@localhost:5432/UrbanWatt
```

Puis lancer :

```
uvicorn app.main:app --reload
```

Le terminal doit afficher `Application startup complete.` L'interface est sur http://localhost:8000.

---

## 4. Utilisation

- La page affiche les **statistiques du réseau**, puis la **liste des stations** regroupées par ville. Chaque station porte un voyant par borne : rond vert pour une borne disponible, cercle jaune pour une borne en maintenance, losange rouge pour une borne hors service. La forme permet de distinguer les états sans la couleur.
- Cliquer sur une station affiche son panneau, son adresse, ses statistiques et le **tableau de ses bornes**.
- L'adresse de la page change (`?station=12`). On peut donc partager le lien d'une station ou utiliser les boutons Précédent et Suivant du navigateur.
- L'indicateur en haut à droite montre l'état de l'API et de la base. Il est revérifié toutes les 30 secondes.
- La page s'adapte aux écrans de téléphone et au mode sombre du système.

---

## 5. Référence de l'API

Toutes les réponses sont en JSON. En cas d'erreur, le corps est toujours de la forme `{"detail": "message lisible"}`.

| Méthode | Route | Description | Codes |
|---|---|---|---|
| GET | `/api/stations` | Toutes les stations, triées par ville, avec l'état de leurs bornes | 200, 503 |
| GET | `/api/stations/{id}/bornes` | Bornes d'une station, avec leur état, leurs incidents ouverts et leur activité | 200, 404, 422, 503 |
| GET | `/api/stations/{id}` | Détail d'une station : parc, connecteurs, recharges, énergie délivrée | 200, 404, 422, 503 |
| GET | `/api/statistiques` | Chiffres clés du réseau | 200, 503 |
| GET | `/api/sante` | État de l'API et de la base | 200, 503 |

### Exemple : `GET /api/stations`

```json
[
  {
    "id_station": 62,
    "code_station": "ST-AMI-003",
    "nom_station": "Amiens Est 3",
    "ville": "Amiens",
    "adresse": "114 rue de la Recharge (adresse fictive)",
    "date_ouverture": "2025-04-24",
    "nb_bornes": 5,
    "bornes_disponibles": 5,
    "bornes_maintenance": 0,
    "bornes_hors_service": 0,
    "puissance_totale_kw": 236.0,
    "puissance_max_kw": 150.0,
    "incidents_ouverts": 8
  }
]
```

### Exemple : `GET /api/stations/1/bornes`

```json
[
  {
    "id_borne": 502,
    "code_borne": "BR-LIL-00502",
    "puissance_kw": 50.0,
    "connecteur": "CCS",
    "etat": "disponible",
    "incidents_ouverts": 1,
    "nb_sessions": 501,
    "energie_kwh": 10811.49,
    "derniere_session": "2026-11-11T20:00:00"
  }
]
```

### Exemples d'erreurs

| Requête | Code | Réponse |
|---|---|---|
| `GET /api/stations/9999/bornes` | 404 | `{"detail": "Station 9999 introuvable"}` |
| `GET /api/stations/abc/bornes` | 422 | `{"detail": "Paramètre « id_station » invalide : doit être un nombre entier"}` |
| `GET /api/stations/0/bornes` | 422 | `{"detail": "Paramètre « id_station » invalide : doit être supérieur ou égal à 1"}` |
| `GET /api/inconnu` | 404 | `{"detail": "Route /api/inconnu inconnue"}` |
| N'importe quelle route, base arrêtée | 503 | `{"detail": "Base de données indisponible"}` |

Temps de réponse mesurés sur le jeu de données du projet : 2 à 6 ms par requête.

---

## 6. Gestion des erreurs

### Côté API

- **Validation des paramètres :** `id` doit être un entier compris entre 1 et 2 147 483 647. Sinon, l'API renvoie une 422 avec un message en français.
- **Station inexistante :** 404 avec un message explicite.
- **Base injoignable :** 503. Le pool abandonne après 5 secondes, et chaque requête SQL est limitée à 5 secondes. Les connexions sont vérifiées avant usage : après un redémarrage de PostgreSQL, l'API se reconnecte d'elle-même.
- **Erreur SQL imprévue :** 500 avec un message générique. Le détail technique n'est écrit que dans les journaux du serveur, jamais renvoyé au navigateur.

### Côté interface

Chaque zone de la page (statistiques, liste des stations, détail) gère ses erreurs séparément : une panne sur l'une ne bloque pas les autres. Chaque message dit ce qui s'est passé et quoi faire. Un bouton **Réessayer** apparaît quand un nouvel essai a du sens.

| Situation | Message affiché | Réessayer |
|---|---|---|
| API arrêtée ou réseau coupé | Impossible de joindre l'API | Oui |
| Pas de réponse en 8 secondes | Le serveur met trop de temps à répondre | Oui |
| Base de données arrêtée (503) | Base de données indisponible | Oui |
| Station inexistante (404) | Station introuvable, avec un bouton « Revenir à la liste » | Non |
| Identifiant invalide (422) | Requête invalide | Non |
| Erreur serveur (500) | Erreur du serveur | Oui |
| Appareil hors ligne | Bandeau « Vous êtes hors ligne » ; les données se rechargent au retour du réseau | Automatique |

De plus, quand on clique sur une autre station pendant un chargement, la requête précédente est annulée. Une réponse lente ne peut donc pas remplacer la station choisie ensuite.

### Démontrer chaque erreur

| Erreur | Comment la provoquer |
|---|---|
| Station introuvable | Ouvrir http://localhost:8000/?station=9999 |
| Identifiant invalide | Ouvrir http://localhost:8000/?station=abc |
| Base indisponible | Dans `infra` : `docker compose stop postgres`, puis cliquer sur une station (relancer avec `docker compose start postgres`, puis **Réessayer**) |
| API injoignable | Avec la page ouverte, arrêter le portail (`docker compose stop app` dans `infra`, ou Ctrl+C sans Docker), puis cliquer sur une station |
| Hors ligne | Dans les outils de développement du navigateur (F12 → Réseau), choisir « Hors connexion » |

Les captures de ces situations se trouvent dans `docs/captures/`.

---

## 7. Sécurité

- **Requêtes paramétrées :** les valeurs reçues sont transmises séparément du SQL (`%(id)s`), ce qui rend l'injection SQL impossible. Une tentative comme `/api/stations/1' OR 1=1--/bornes` est rejetée en 422 avant même d'atteindre la base.
- **Moindre privilège :** l'API se connecte avec le rôle `urbanwatt_app` (`sql/init/05_role_applicatif.sql`), jamais avec `postgres`. Ce rôle ne peut que lire, et seulement ce que le portail affiche : les tables `stations` et `bornes`, les colonnes `id_borne` et `statut` des incidents, les colonnes `id_borne`, `debut_session` et `energie_kwh` des sessions. Il n'a aucun accès aux clients, aux véhicules ni aux paiements. En plus, les transactions de l'API sont en lecture seule. Même en cas de faille, aucune donnée ne peut être modifiée, ni aucune donnée personnelle lue.
- **Pas d'injection HTML :** l'interface insère les données avec `textContent`, jamais avec `innerHTML`.
- **En-têtes HTTP :** une politique de sécurité du contenu (CSP) n'autorise que les scripts et styles du site lui-même. S'y ajoutent `X-Frame-Options: DENY` et `X-Content-Type-Options: nosniff`.
- **Secrets :** le mot de passe du rôle est `APP_DB_PASSWORD` dans `infra/.env`, exclu du dépôt par `.gitignore`. Aucun mot de passe n'est écrit dans le code.
- **Conteneur :** le portail tourne avec un utilisateur sans droits root, et son port n'est ouvert que sur le PC (`127.0.0.1:8000`).
- **Aucune ressource externe :** les polices et le pictogramme sont inclus dans le projet. L'interface fonctionne donc sans accès à internet.

---

## 8. Structure du projet

```
app/
├── app/
│   ├── main.py              Application FastAPI : routes, gestion des erreurs, en-têtes de sécurité
│   ├── config.py            Lecture de la configuration (variables d'environnement ou .env)
│   ├── db.py                Pool de connexions PostgreSQL et fonctions de requête
│   ├── schemas.py           Modèles des réponses JSON (documentation Swagger)
│   └── routers/
│       └── stations.py      Endpoints stations, bornes et statistiques
├── static/
│   ├── index.html           Page unique de l'interface
│   ├── css/style.css        Styles (mode clair et sombre, mobile)
│   ├── js/api.js            Appels à l'API et classement des erreurs
│   ├── js/app.js            Affichage des stations, des bornes et des statistiques
│   ├── fonts/               Police Barlow (licence OFL)
│   ├── img/pictogramme.svg  Pictogramme de borne
│   └── favicon.svg
├── docs/captures/           Captures d'écran de la page et des erreurs
├── Dockerfile               Image du portail (service app de infra/docker-compose.yaml)
├── .dockerignore            Fichiers exclus de l'image
├── requirements.txt         Dépendances Python
├── .env.example             Configuration pour un lancement sans Docker
└── README.md
```

Le rôle PostgreSQL du portail est créé par `sql/init/05_role_applicatif.sql`, à la racine du projet.

### Choix techniques

- **FastAPI** valide automatiquement les paramètres et génère la documentation Swagger (`/docs`), utile pour tester l'API sans l'interface.
- **SQL écrit à la main, sans ORM :** chaque requête est lisible, et elle s'appuie sur les index créés pour la base. Par exemple, `idx_sessions_borne_debut` sert à l'activité des bornes.
- **JavaScript sans framework :** pas d'étape de compilation, la page est servie telle quelle par l'API.

---

## 9. Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| La page affiche « Base de données indisponible » | Base arrêtée | Dans `infra` : `docker compose ps`, puis `docker compose start postgres` et **Réessayer** |
| `docker compose logs app` affiche `password authentication failed for user "urbanwatt_app"` | `APP_DB_PASSWORD` modifié dans `infra/.env` après la création de la base : le rôle a gardé l'ancien mot de passe | Dans pgAdmin : `ALTER ROLE urbanwatt_app PASSWORD '...';` avec la nouvelle valeur, ou recréer la base (`docker compose down -v`, puis `up -d --build`) |
| `docker compose logs app` affiche `role "urbanwatt_app" does not exist` ou `permission denied for table ...` | Base créée avant le script `05_role_applicatif.sql`, ou avec une ancienne version | Recréer la base : `docker compose down -v`, puis `docker compose up -d --build` |
| `urbanwatt-app` reste `unhealthy` | Le portail ne joint pas la base | `docker compose logs app` donne la cause exacte |
| `relation "urbanwatt.stations" does not exist` | Tables dans un autre schéma | Vérifier le schéma dans pgAdmin (`UrbanWatt → Schemas`) |
| Sans Docker : `uvicorn` n'est pas reconnu | Environnement virtuel non activé | Relancer l'activation (voir § 3) |
| Sans Docker : `Address already in use` | Port 8000 occupé, souvent par le portail du compose | `docker compose stop app`, ou `uvicorn app.main:app --reload --port 8001` |
| Sans Docker : `password authentication failed` alors que le mot de passe est juste | Fichier `app/.env` absent ou mal nommé | Refaire la copie de `.env.example` (voir § 3) |
