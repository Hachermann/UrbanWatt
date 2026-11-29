# Sauvegardes

Ce dossier contient la procédure de sauvegarde et de restauration de la base, et la preuve que la restauration fonctionne.

## Procédure

La procédure complète, pas à pas, est dans [`docs/demarches/sauvegarde_restauration.md`](../docs/demarches/sauvegarde_restauration.md). En résumé :

1. **Sauvegarder** la base UrbanWatt avec pgAdmin : clic droit sur la base **UrbanWatt**, et non sur le schéma `urbanwatt`, puis **Backup...**, format **Custom**. On peut aussi utiliser `pg_dump` dans le conteneur.
2. **Restaurer** la sauvegarde dans une base de test vide et séparée, `urbanwatt_test` (clic droit > **Restore...**).
3. **Vérifier** : les mêmes requêtes, lancées sur les deux bases, donnent le même nombre de lignes pour les 9 tables, et le même nombre d'index et de contraintes.

## Preuve de restauration

Restauration testée sur Docker le 29/11/2026 : sauvegarde de la base UrbanWatt au format Custom, restauration dans `Urbanwatt_test`, comparaison des comptages puis de la structure. La restauration s'est terminée sans erreur.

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

| Structure | UrbanWatt | Urbanwatt_test |
|---|---:|---:|
| Index du schéma `urbanwatt` | 21 | 21 |
| Contraintes du schéma `urbanwatt` | 47 | 47 |

Capture des résultats sur les deux bases : [`preuve_restauration.png`](preuve_restauration.png).

Un premier essai, le même jour, avait été fait avec une sauvegarde du schéma `urbanwatt` au lieu de la base : comptages identiques, mais une contrainte et un index de moins dans la base restaurée. Explication dans les points d'attention de la procédure.

## Ce qui n'est pas versionné

Les fichiers de sauvegarde eux-mêmes (`*.dump`) ne sont **jamais** ajoutés à Git : le `.gitignore` à la racine du dépôt les exclut. Ce sont des fichiers binaires volumineux, et la base peut être reconstruite à tout moment à partir des CSV de `sql/data`.

Une sauvegarde ne contient aucun mot de passe : `pg_dump` sauvegarde le contenu d'une base, pas les comptes PostgreSQL.
