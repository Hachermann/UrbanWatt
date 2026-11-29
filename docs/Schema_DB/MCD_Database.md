# MCD du réseau de bornes de recharge

Modèle conceptuel (Merise) déduit des 9 tables : 9 entités et 8 associations binaires, de type 1,1 – 0,n, 1,1 – 0,1 ou 1,1 – 1,n. Les cardinalités sont vérifiées sur les données.

Une cardinalité se lit du côté de l'entité : le « 0,n » près de CLIENT signifie qu'un client participe de 0 à n fois à POSSÉDER, donc qu'il possède de 0 à n véhicules. Sur petit écran, le schéma défile horizontalement.

## Schéma

Entités en rectangle (identifiant souligné), associations en forme arrondie. Le schéma est écrit en Mermaid : GitHub l'affiche directement. Une image du même schéma est disponible pour le rapport : `MCD_Database.png`.

```mermaid
flowchart LR
    CLIENT["<b>CLIENT</b><br/><u>id_client</u><br/>prenom<br/>nom<br/>email<br/>ville<br/>date_inscription"]
    VEHICULE["<b>VEHICULE</b><br/><u>id_vehicule</u><br/>immatriculation<br/>marque<br/>modele<br/>capacite_batterie_kwh"]
    SESSION["<b>SESSION_RECHARGE</b><br/><u>id_session</u><br/>debut_session<br/>fin_session<br/>energie_kwh<br/>cout_eur<br/>statut"]
    PAIEMENT["<b>PAIEMENT</b><br/><u>id_paiement</u><br/>date_paiement<br/>montant_eur<br/>mode_paiement<br/>statut"]
    BORNE["<b>BORNE</b><br/><u>id_borne</u><br/>code_borne<br/>puissance_kw<br/>connecteur<br/>etat"]
    STATION["<b>STATION</b><br/><u>id_station</u><br/>code_station<br/>nom_station<br/>ville<br/>adresse<br/>date_ouverture"]
    INCIDENT["<b>INCIDENT</b><br/><u>id_incident</u><br/>date_signalement<br/>date_resolution<br/>categorie<br/>gravite<br/>statut<br/>description"]
    INTERVENTION["<b>INTERVENTION</b><br/><u>id_intervention</u><br/>date_debut<br/>date_fin<br/>statut<br/>compte_rendu"]
    TECHNICIEN["<b>TECHNICIEN</b><br/><u>id_technicien</u><br/>prenom<br/>nom<br/>email"]

    POSSEDER(["POSSÉDER"])
    EFFECTUER(["EFFECTUER"])
    REGLER(["RÉGLER"])
    ACCUEILLIR(["ACCUEILLIR"])
    COMPORTER(["COMPORTER"])
    CONCERNER(["CONCERNER"])
    TRAITER(["TRAITER"])
    REALISER(["RÉALISER"])

    CLIENT ---|"0,n"| POSSEDER ---|"1,1"| VEHICULE
    VEHICULE ---|"0,n"| EFFECTUER ---|"1,1"| SESSION
    SESSION ---|"0,1"| REGLER ---|"1,1"| PAIEMENT
    BORNE ---|"0,n"| ACCUEILLIR ---|"1,1"| SESSION
    STATION ---|"1,n"| COMPORTER ---|"1,1"| BORNE
    BORNE ---|"0,n"| CONCERNER ---|"1,1"| INCIDENT
    INCIDENT ---|"0,n"| TRAITER ---|"1,1"| INTERVENTION
    TECHNICIEN ---|"0,n"| REALISER ---|"1,1"| INTERVENTION
```

## Règles de gestion : chaque cardinalité justifiée

| Association | Règle | Dans les données |
| --- | --- | --- |
| POSSÉDER | Un client possède de 0 à n véhicules ; un véhicule appartient à un seul client. | 4 479 clients sans véhicule, 7 au maximum |
| EFFECTUER | Un véhicule effectue de 0 à n sessions ; une session est effectuée par un seul véhicule. | 1 véhicule sans session, 39 au maximum |
| ACCUEILLIR | Une borne accueille de 0 à n sessions ; une session a lieu sur une seule borne. | De 246 à 605 sessions par borne |
| RÉGLER | Une session est réglée par 0 ou 1 paiement ; un paiement règle une seule session. | 32 700 sessions sans paiement (annulées ou interrompues), jamais plus d'un, garanti par la contrainte `UNIQUE (id_session)` |
| COMPORTER | Une station comporte de 1 à n bornes ; une borne appartient à une seule station. | 5 bornes dans chaque station |
| CONCERNER | Une borne connaît de 0 à n incidents ; un incident concerne une seule borne. | De 1 à 18 incidents par borne |
| TRAITER | Un incident est traité par 0 à n interventions ; une intervention traite un seul incident. | 838 incidents sans intervention, jamais plus d'une |
| RÉALISER | Un technicien réalise de 0 à n interventions ; une intervention est réalisée par un seul technicien. | De 22 à 52 interventions par technicien |

**Choix des cardinalités maximales.** RÉGLER est en 0,1 côté session : le sujet précise qu'un paiement concerne une seule session, et la base l'impose avec la contrainte `UNIQUE` sur `paiements.id_session`, qui empêche de facturer deux fois la même session. TRAITER reste en 0,n côté incident : le sujet prévoit de 0 à N interventions par incident, même si les données n'en montrent jamais plus d'une.

SESSION_RECHARGE et INTERVENTION sont des entités, pas des associations porteuses : elles ont leur propre identifiant, et PAIEMENT dépend de SESSION_RECHARGE.

## Passage au MLD : on retrouve les 9 tables

Chaque association disparaît : l'identifiant de l'entité côté 0,n, 0,1 ou 1,n devient une clé étrangère (#) dans l'entité côté 1,1. Pour RÉGLER (0,1), la clé étrangère #id_session de PAIEMENT porte en plus une contrainte d'unicité.

- **STATION** (id_station, code_station, nom_station, ville, adresse, date_ouverture)
- **BORNE** (id_borne, code_borne, puissance_kw, connecteur, etat, #id_station)
- **CLIENT** (id_client, prenom, nom, email, ville, date_inscription)
- **VEHICULE** (id_vehicule, immatriculation, marque, modele, capacite_batterie_kwh, #id_client)
- **SESSION_RECHARGE** (id_session, debut_session, fin_session, energie_kwh, cout_eur, statut, #id_borne, #id_vehicule)
- **PAIEMENT** (id_paiement, date_paiement, montant_eur, mode_paiement, statut, #id_session)
- **TECHNICIEN** (id_technicien, prenom, nom, email)
- **INCIDENT** (id_incident, date_signalement, date_resolution, categorie, gravite, statut, description, #id_borne)
- **INTERVENTION** (id_intervention, date_debut, date_fin, statut, compte_rendu, #id_incident, #id_technicien)

Identifiant souligné, clé étrangère précédée de #. Le schéma physique est dans `MLD_Database.png`, et le type et la signification de chaque colonne dans `dictionnaire_donnees.md`.