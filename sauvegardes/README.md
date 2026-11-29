# Sauvegardes

Ce dossier contient la procédure de sauvegarde et de restauration de la base, et la preuve que la restauration fonctionne.

## Procédure

La procédure complète, pas à pas, est dans [`docs/demarches/sauvegarde_restauration.md`](../docs/demarches/sauvegarde_restauration.md). En résumé :

1. **Sauvegarder** la base UrbanWatt avec pgAdmin (clic droit > **Backup...**, format **Custom**) ou avec `pg_dump` dans le conteneur.
2. **Restaurer** la sauvegarde dans une base de test vide et séparée, `urbanwatt_test` (clic droit > **Restore...**).
3. **Vérifier** : la même requête de comptage, lancée sur les deux bases, donne le même nombre de lignes pour les 9 tables.

## Preuve de restauration

Restauration testée le 27/11/2026 : sauvegarde de UrbanWatt, restauration dans `urbanwatt_test`, comparaison des comptages.

| Table | UrbanWatt | urbanwatt_test |
|---|---:|---:|
| `bornes` | 600 | 600 |
| `clients` | 15 000 | 15 000 |
| `incidents` | 5 000 | 5 000 |
| `interventions` | 4 162 | 4 162 |
| `paiements` | 217 300 | 217 300 |
| `sessions_recharge` | 250 000 | 250 000 |
| `stations` | 120 | 120 |
| `techniciens` | 120 | 120 |
| `vehicules` | 18 000 | 18 000 |

Capture des deux résultats : `preuve_restauration.png` (à ajouter dans ce dossier).

## Ce qui n'est pas versionné

Les fichiers de sauvegarde eux-mêmes (`*.dump`) ne sont **jamais** ajoutés à Git : le `.gitignore` à la racine du dépôt les exclut. Ce sont des fichiers binaires volumineux, et la base peut être reconstruite à tout moment à partir des CSV de `sql/data`.

Une sauvegarde ne contient aucun mot de passe : `pg_dump` sauvegarde le contenu d'une base, pas les comptes PostgreSQL.
