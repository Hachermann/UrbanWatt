# Besoin et règles de gestion

Ce document reprend le besoin exprimé dans le sujet, puis montre comment chaque règle de gestion est appliquée dans la base. Le modèle lui-même est décrit dans `Schema_DB/MCD_Database.md` (MCD et MLD) et `Schema_DB/dictionnaire_donnees.md` (colonnes).

## 1. Contexte

UrbanWatt exploite un réseau de stations de recharge pour véhicules électriques. Le projet remplace des tableaux tenus à la main par une base de données centralisée, qui couvre quatre domaines :

- les stations et leurs bornes ;
- les clients et leurs véhicules ;
- les sessions de recharge et leurs paiements ;
- les incidents sur les bornes et les interventions des techniciens.

Les données sont fictives et fournies pour l'enseignement : 9 fichiers CSV, aucune donnée personnelle réelle.

## 2. Besoins et réponses apportées

| Besoin | Réponse dans le projet |
|---|---|
| **Service exploitation** | |
| Consulter l'activité du réseau | Requêtes Q5, Q9, Q11, Q13, Q29 (`sql/03_requetes.sql`) ; index sur la date des sessions (`idx_sessions_debut`) |
| Identifier rapidement les incidents | Requêtes Q7, Q8, Q18, Q25 |
| Afficher les bilans d'utilisation | Requêtes Q11, Q13, Q20, Q22, Q27, Q30 |
| Retrouver les recharges par véhicule | Requêtes Q3, Q16, Q26, Q31 ; index `idx_sessions_vehicule_debut` |
| **Équipe informatique** | |
| Garantir la cohérence des données | Clés primaires et étrangères, contraintes `UNIQUE` et `CHECK` (`sql/init/01` et `04`) ; contrôles `sql/02_verifications.sql` et `sql/check_integrite_donnees.sql` |
| Assurer l'accessibilité | Portail web (`app/`) : stations et bornes consultables depuis un navigateur, avec les statistiques du réseau, de chaque station et de chaque borne, et des messages d'erreur clairs ; base, pgAdmin et portail lancés par une seule commande Docker |
| Permettre la restauration du service | Sauvegarde `pg_dump` et restauration testée (`docs/demarches/sauvegarde_restauration.md`) ; base reconstructible à tout moment depuis les CSV |

## 3. Règles de gestion du sujet

Pour chaque règle, la colonne de droite indique ce qui l'impose dans la base. Une règle imposée par une contrainte ne peut pas être violée : PostgreSQL refuse la ligne.

| Code | Règle | Mise en œuvre |
|---|---|---|
| RG01 | Une station a un code unique, une ville et une adresse. | `stations.code_station` `UNIQUE NOT NULL` ; `ville`, `adresse` `NOT NULL` |
| RG02 | Une station regroupe plusieurs bornes ; une borne appartient à une seule station. | Clé étrangère `bornes.id_station`, `NOT NULL` |
| RG03 | Une borne possède une puissance et un état. | `puissance_kw > 0` ; `etat` dans (`disponible`, `maintenance`, `hors_service`) |
| RG04 | Un incident est ouvert ou résolu. | `statut` dans (`ouvert`, `resolu`) ; date de résolution renseignée si et seulement si l'incident est résolu |
| RG05 | Un incident donne lieu à 0 à N interventions de technicien. | Clé étrangère `interventions.id_incident`, sans contrainte d'unicité |
| RG06 | Un client peut posséder plusieurs véhicules ; chaque véhicule appartient à un seul client. | Clé étrangère `vehicules.id_client`, `NOT NULL` |
| RG07 | Un véhicule peut effectuer plusieurs sessions, sur différentes bornes. | Clés étrangères `sessions_recharge.id_vehicule` et `id_borne`, sans contrainte d'unicité |
| RG08 | Une session concerne un seul véhicule et une seule borne. | Les deux clés étrangères sont `NOT NULL` |
| RG09 | Une session est terminée, interrompue ou annulée. | `statut` dans (`terminee`, `interrompue`, `annulee`) |
| RG10 | Une session annulée peut ne comporter ni fin, ni énergie, ni coût. | Colonnes `fin_session`, `energie_kwh`, `cout_eur` facultatives ; une session annulée n'a ni énergie ni coût, une session terminée a forcément les trois |
| RG11 | Un paiement concerne une session. | Clé étrangère `paiements.id_session` `NOT NULL`, et `UNIQUE` : une session n'est jamais payée deux fois |
| RG12 | Un paiement accepté est un encaissement ; les paiements refusés ou en attente sont exclus du chiffre d'affaires. | `statut` dans (`accepte`, `refuse`, `en_attente`) ; Q22 ne somme que les paiements `accepte` |
| RG13 | Les identifiants des stations, des bornes et les immatriculations sont uniques. | `UNIQUE` sur `code_station`, `code_borne`, `immatriculation`, en plus des clés primaires |
| RG14 | L'intégrité référentielle est contrôlée strictement. | 8 clés étrangères ; aucune ligne orpheline (`sql/02_verifications.sql`) |

## 4. Règles complémentaires retenues par l'équipe

L'analyse des données a fait apparaître d'autres règles de bon sens. Elles sont appliquées par `sql/init/04_contrainte_integrite.sql`, ou vérifiées par `sql/check_integrite_donnees.sql` quand une contrainte n'est pas possible.

| Règle | Mise en œuvre |
|---|---|
| Une fin est postérieure au début (sessions, incidents, interventions). | Contraintes `CHECK` sur les dates |
| Une intervention est terminée si et seulement si elle a une date de fin. | Contrainte `CHECK` |
| Un email ne correspond qu'à un seul client ou un seul technicien, et a un format valide. | `UNIQUE` et `CHECK` sur les emails |
| Montants, énergies et capacités sont positifs ; les modes de paiement et connecteurs appartiennent à une liste fermée. | Contraintes `CHECK` |
| Une borne ne sert qu'une session à la fois. | Contrainte d'exclusion `excl_sessions_borne_occupee` |
| Une borne Type2 (courant alternatif) ne dépasse pas 43 kW. | Contrainte `CHECK ... NOT VALID` : appliquée aux nouvelles lignes, 5 bornes existantes à corriger |
| Un véhicule ne recharge qu'à un seul endroit à la fois. | Non imposée : 1 388 sessions existantes se chevauchent. Vérifiée par le script de contrôle |
| Règles entre plusieurs tables (session après l'inscription du client, énergie compatible avec la puissance et la durée, montant payé égal au coût). | Une contrainte `CHECK` ne peut pas lire une autre table : vérifiées par le script de contrôle |

Les anomalies relevées dans les données, et leur traitement, sont détaillées dans `demarches/ajout_tables_et_données.md`.

## 5. Normalisation

Le schéma est en troisième forme normale :

- **1re forme normale** : chaque colonne contient une seule valeur (pas de liste dans une cellule).
- **2e forme normale** : chaque table a une clé primaire sur une seule colonne, donc aucune colonne ne dépend d'une partie seulement de la clé.
- **3e forme normale** : aucune colonne non clé ne dépend d'une autre colonne non clé. Par exemple, la ville d'une borne n'est pas stockée dans `bornes` : elle se retrouve par sa station.

Deux redondances apparentes sont volontaires :

- **`paiements.montant_eur` et `sessions_recharge.cout_eur`** : le coût est ce que la session devait coûter, le montant est ce qui a été réellement payé. Les deux peuvent légitimement différer (remise, régularisation). Le script de contrôle vérifie qu'ils sont égaux dans les données actuelles.
- **Les codes `BR-LIL-01` et `ST-LIL`** : le code d'une borne reprend l'abréviation de sa ville. C'est un identifiant de terrain, lisible par les techniciens. Le script de contrôle vérifie qu'il correspond bien à la station de la borne.
