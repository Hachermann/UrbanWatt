# Création des tables et import des données

Ce document décrit comment la base est créée et alimentée à partir des 9 fichiers CSV, les problèmes rencontrés à l'import, et les anomalies trouvées dans les données avec leur traitement.

## 1. Procédure

### Import automatique (méthode retenue)

Au premier démarrage de la base avec Docker (`docker compose up -d`, voir `installation_pgadmin_postgres.md`), PostgreSQL exécute les scripts de `sql/init` dans l'ordre de leur nom :

| Script | Rôle |
|---|---|
| `01_UrbanWatt.sql` | Crée le schéma `urbanwatt`, en fait le schéma par défaut de la base, puis crée les 9 tables, leurs clés primaires et leurs 8 clés étrangères |
| `02_charger_csv_postgresql.sql` | Charge les 9 CSV de `sql/data`, recale les compteurs d'identifiants, puis affiche le nombre de lignes par table |
| `03_index.sql` | Crée les index justifiés dans `creation_index.md` |
| `04_contrainte_integrite.sql` | Ajoute les contraintes d'intégrité (`CHECK`, `UNIQUE`, exclusion) |
| `05_role_applicatif.sql` | Crée le rôle `urbanwatt_app`, aux droits minimaux |

Les scripts ne s'exécutent que si la base est vide. Pour tout recréer : `docker compose down -v`, puis `docker compose up -d`.

### Ordre des imports

Une clé étrangère ne peut pointer que vers une ligne qui existe déjà. Les tables parentes sont donc chargées avant les tables enfants :

1. `techniciens`, `stations`, `clients` (aucune clé étrangère) ;
2. `bornes` (→ stations), `vehicules` (→ clients) ;
3. `incidents` (→ bornes), `sessions_recharge` (→ bornes, véhicules) ;
4. `paiements` (→ sessions), `interventions` (→ incidents, techniciens).

### Format des fichiers

Chaque fichier est chargé avec la commande `COPY`, réglée sur le format du sujet :

```sql
COPY clients (id_client, prenom, nom, email, ville, date_inscription)
    FROM '/data/clients.csv'
    WITH (FORMAT csv, HEADER true, DELIMITER ';', ENCODING 'UTF8');
```

| Format du sujet | Prise en compte |
|---|---|
| Séparateur `;` | `DELIMITER ';'` |
| Première ligne = noms des colonnes | `HEADER true` |
| Décimaux avec un point | Format lu nativement par PostgreSQL |
| Dates au format ISO | Format lu nativement par PostgreSQL |
| Cellule vide = valeur manquante | En mode CSV, une cellule vide devient `NULL` |
| Accents (`Lille République`) | `ENCODING 'UTF8'` |

### Import manuel (méthode initiale)

Avant la mise en place de Docker, les CSV ont été importés un par un avec l'interface de pgAdmin : clic droit sur une table > **Import/Export Data...**, format `csv`, en-tête activé, séparateur `;`, encodage `UTF8`, en respectant le même ordre.

## 2. Résultat de l'import

Toutes les lignes des 9 fichiers sont chargées, aucune n'est rejetée. Les comptages sont vérifiés par `sql/02_verifications.sql`.

| Table | Lignes attendues | Lignes chargées |
|---|---:|---:|
| `stations` | 120 | 120 |
| `bornes` | 600 | 600 |
| `clients` | 15 000 | 15 000 |
| `vehicules` | 18 000 | 18 000 |
| `sessions_recharge` | 250 000 | 250 000 |
| `paiements` | 217 300 | 217 300 |
| `incidents` | 5 000 | 5 000 |
| `techniciens` | 120 | 120 |
| `interventions` | 4 162 | 4 162 |

## 3. Problèmes rencontrés à l'import et corrections

| Problème | Conséquence | Correction |
|---|---|---|
| Nom de schéma écrit `"Urbanwatt"` dans certains scripts et `urbanwatt` dans d'autres | Pour PostgreSQL, ce sont deux schémas différents : erreur « relation does not exist » | Un seul nom, `urbanwatt`, en minuscules et sans guillemets, dans tous les scripts |
| Chemins relatifs dans le script de chargement (`FROM 'clients.csv'`) | `COPY` lit les fichiers côté serveur : PostgreSQL ne trouve pas le fichier | Le dossier `sql/data` est monté dans le conteneur sous `/data`, et les chemins sont absolus (`/data/clients.csv`) |
| Scripts d'initialisation exécutés par ordre alphabétique | Le chargement s'exécutait avant la création des tables | Préfixes numériques : `01_`, `02_`, `03_`… |
| Identifiants fournis par les CSV | Les compteurs `IDENTITY` restaient à 1 : le prochain `INSERT` sans identifiant aurait échoué (clé déjà utilisée) | Compteurs recalés sur le plus grand identifiant avec `setval` |
| Fins de ligne Windows (CRLF) dans les CSV | Risque d'un caractère invisible en fin de dernière colonne (`disponible\r`) | Vérifié : `COPY` gère les fins de ligne Windows, aucune valeur ne contient de retour chariot |
| Types `decimal` sans précision pour les montants et les énergies | Aucune limite sur le nombre de décimales | Types `numeric` à 2 décimales, comme dans les CSV ; les résultats des 31 requêtes sont identiques |

## 4. Anomalies dans les données

Après l'import, le script `sql/check_integrite_donnees.sql` contrôle 38 règles métier. Il relève 4 anomalies dans les données fournies :

| Anomalie | Lignes | Détail |
|---|---:|---|
| Borne Type2 annoncée à plus de 43 kW | 5 | `BR-BOR-01` (50 kW), `BR-LIL-01` (100 kW), `BR-NAN-01` (100 kW), `BR-MON-01` (150 kW), `BR-TOU-01` (150 kW). Une prise Type2 (courant alternatif) est limitée à 43 kW |
| Véhicule qui commence une session alors qu'il est déjà en charge ailleurs | 1 388 | 1 309 véhicules concernés |
| Énergie délivrée supérieure à « puissance de la borne × durée » | 86 | Sessions terminées sur des bornes de 22 et 50 kW ; jusqu'à 3,7 fois le maximum physiquement possible |
| Session commencée avant l'inscription du client | 1 | Session n° 55 du 26/02/2026, client n° 52 inscrit le 02/03/2026 |

Le script signale aussi une contrainte « non validée » : c'est la contrainte sur les bornes Type2, volontairement créée en `NOT VALID` (voir ci-dessous). Ce n'est pas une anomalie supplémentaire.

### Traitement retenu

Le sujet impose d'utiliser strictement le jeu de données fourni. Les anomalies **sont donc conservées et documentées**, pas corrigées. En revanche, la base empêche qu'elles se reproduisent quand c'est possible :

| Anomalie | Traitement |
|---|---|
| Bornes Type2 au-delà de 43 kW | Contrainte `chk_bornes_type2_puissance` créée en `NOT VALID` : elle refuse toute nouvelle borne ou modification incohérente, sans bloquer les 5 bornes existantes. Après correction de ces bornes : `ALTER TABLE urbanwatt.bornes VALIDATE CONSTRAINT chk_bornes_type2_puissance;` |
| Véhicule en charge à deux endroits | La contrainte d'exclusion qui l'interdirait est prête dans `04_contrainte_integrite.sql`, en commentaire : une contrainte d'exclusion ne peut pas ignorer les lignes existantes. Elle sera activée après correction des 1 388 sessions |
| Énergie impossible, session avant inscription | Règles qui portent sur deux tables : une contrainte `CHECK` ne peut pas les exprimer. Elles sont surveillées par le script de contrôle, à relancer régulièrement |

Ces anomalies n'affectent pas les requêtes du projet : elles portent sur la vraisemblance des valeurs, pas sur les liens entre les tables, qui sont tous valides.
