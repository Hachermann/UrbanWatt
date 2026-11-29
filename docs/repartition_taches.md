# Répartition des tâches — Projet BDD UrbanWatt

## Équipe

| Membre | Rôle |
|---|---|
| Pierre Paquet-Deom | Dev |
| Alexis Alzaga | Dev |

---

## Avancement

Statuts possibles : À faire · En cours · Bloqué · Terminé. Mis à jour le 29/11.

| Tâche | Responsable | Statut |
|---|---|---|
| T01 · Valider le MCD | Pierre | Terminé |
| T02 · Rédiger le MLD | Pierre | Terminé |
| T03 · Créer les tables | Pierre | Terminé |
| T04 · Importer les données CSV | Pierre | Terminé |
| T05 · Écrire les requêtes SQL | Alexis | Terminé |
| T06 · Vérifier l'intégrité des données | Pierre | Terminé |
| T07 · Sécurité et sauvegardes | Alexis | Terminé |
| T08 · Rédiger le rapport | Pierre, Alexis | À faire |
| T09 · Préparer la soutenance | Pierre, Alexis | À faire |
| T10 · Environnement Docker | Alexis | Terminé |
| T11 · Portail web | Alexis | Terminé |
| T12 · Tests | Alexis | Terminé |

---

## Tâches

### T01 · Valider le MCD
- **Responsable :** Pierre
- **Statut :** Terminé
- **Pour le :** 17/11
- **Détails :** relire les 8 associations et trancher 0,n ou 0,1 pour RÉGLER et TRAITER selon l'énoncé.
- [x] Relire les cardinalités
- [x] Exporter le schéma pour le rapport (`docs/Schema_DB/MCD_Database.png`)

### T02 · Rédiger le MLD
- **Responsable :** Pierre
- **Statut :** Terminé
- **Pour le :** 17/11
- **Détails :** écrire le schéma relationnel (identifiants soulignés, clés étrangères avec #).
- [x] Écrire les 9 relations
- [x] Vérifier la cohérence avec le MCD
- [x] Mettre à jour le schéma physique après les changements de types et de contraintes (`docs/Schema_DB/MLD_Database.png`, 29/11)

### T03 · Créer les tables
- **Responsable :** Pierre
- **Statut :** Terminé
- **Pour le :** 12/11
- **Détails :** CREATE TABLE des 9 tables avec clés primaires, clés étrangères et contraintes.
- [x] Écrire le script
- [x] L'exécuter sur PostgreSQL (Docker)

### T04 · Importer les données CSV
- **Responsable :** Pierre
- **Statut :** Terminé
- **Pour le :** 17/11
- **Détails :** charger les 9 CSV dans l'ordre parents → enfants, d'abord avec l'interface graphique de pgAdmin, puis automatiquement au premier démarrage de Docker (`sql/init/02_charger_csv_postgresql.sql`).
- [x] Importer les 9 fichiers CSV dans pgAdmin
- [x] Créer les tables dans l'ordre
- [x] Vérifier le nombre de lignes
- [x] Créer au moins deux index
- [x] Documenter l'import, les erreurs rencontrées et les anomalies (`docs/demarches/ajout_tables_et_données.md`)

### T05 · Écrire les requêtes SQL
- **Responsable :** Alexis
- **Statut :** Terminé
- **Terminé le :** 29/11
- **Détails :** requêtes demandées par l'énoncé (jointures, agrégats, sous-requêtes…).
- [x] 1-15 : requêtes obligatoires
- [x] 16-24 : 5 questions au choix à traiter obligatoirement
- [x] 25-31 : facultatif, approfondissement
- [x] Documenter les 31 requêtes (`docs/demarches/documentation_requetes_urbanwatt.md`)
- [x] Vérifier les 31 résultats sur Docker, avec une capture par requête ; correction de Q31, dont le résultat n'était pas déterministe

### T06 · Vérifier l'intégrité des données
- **Responsable :** Pierre
- **Statut :** Terminé
- **Terminé le :** 27/11
- **Détails :** contrôler les comptes, les valeurs NULL et les dates incohérentes.
- [x] Comptes par table (`sql/02_verifications.sql` : 24 contrôles)
- [x] Sessions annulées sans paiement (`sql/check_integrite_donnees.sql`, contrôle 36)
- [x] Contraintes `CHECK`, `UNIQUE` et d'exclusion (`sql/init/04_contrainte_integrite.sql`)
- [x] Script de contrôle des règles métier et liste des anomalies restantes (`sql/check_integrite_donnees.sql`)

### T07 · Sécurité et sauvegardes
- **Responsable :** Alexis
- **Statut :** Terminé
- **Terminé le :** 29/11
- **Détails :** les secrets restent hors de Git et un `.env.example` est fourni. Faire une sauvegarde avec `pg_dump`, la restaurer dans une base de test séparée, puis comparer le nombre de lignes avant et après.
- [x] Secrets dans `infra/.env`, ignoré par Git ; `infra/.env.example` sans secret
- [x] Rôle applicatif `urbanwatt_app` aux droits minimaux (`sql/init/05_role_applicatif.sql`)
- [x] Base, pgAdmin et portail accessibles depuis le PC seulement (`127.0.0.1`)
- [x] Sauvegarde avec `pg_dump`, format Custom
- [x] Restauration dans une base de test séparée
- [x] Comparaison des comptages, des index et des contraintes avant et après (`sauvegardes/preuve_restauration.png`)
- [x] Procédure documentée (`docs/demarches/sauvegarde_restauration.md`)

### T08 · Rédiger le rapport
- **Responsable :** Pierre, Alexis
- **Statut :** À faire
- **Pour le :** JJ/MM
- **Détails :** présenter le MCD, le MLD, les choix de conception, les requêtes, l'architecture, la sécurité et les résultats des tests.
- [ ] Plan
- [ ] Rédaction
- [ ] Relecture

### T09 · Préparer la soutenance
- **Responsable :** Pierre, Alexis
- **Statut :** À faire
- **Pour le :** JJ/MM
- **Détails :** support de présentation et démonstration : démarrage de la base, portail, requête d'analyse, restauration.
- [ ] Slides
- [ ] Démonstration
- [ ] Répétition

### T10 · Environnement Docker
- **Responsable :** Alexis
- **Statut :** Terminé
- **Terminé le :** 29/11
- **Détails :** lancer PostgreSQL, pgAdmin et le portail avec une seule commande, la base étant créée et remplie au premier démarrage.
- [x] `infra/docker-compose.yaml` : PostgreSQL 18, pgAdmin et portail
- [x] Initialisation automatique : schéma, import des CSV, index, contraintes, rôle applicatif (`sql/init/`)
- [x] Serveur UrbanWatt pré-enregistré dans pgAdmin
- [x] Procédure de lancement et problèmes rencontrés (`docs/demarches/installation_pgadmin_postgres.md`)

### T11 · Portail web
- **Responsable :** Alexis
- **Statut :** Terminé
- **Terminé le :** 29/11
- **Détails :** API et page web de consultation des stations et des bornes, connectées à la base avec le rôle `urbanwatt_app`.
- [x] API : stations, bornes d'une station, statistiques, état de santé
- [x] Page web : statistiques du réseau, liste des stations, détail d'une station
- [x] Messages d'erreur clairs (404, 422, 503), sans détail technique
- [x] Image Docker du portail (`app/Dockerfile`)
- [x] Documentation (`app/README.md`)

### T12 · Tests
- **Responsable :** Alexis
- **Statut :** Terminé
- **Terminé le :** 29/11
- **Détails :** stratégie de tests, exécution des scénarios et compte rendu, avec les risques techniques et les corrections.
- [x] Rédiger les 11 scénarios (`docs/tests/strategie_et_resultats_tests.md`)
- [x] Les exécuter sur Docker, avec une capture par scénario (`docs/captures/`)
- [x] Documenter les risques et les corrections ; statut global : Réussite
