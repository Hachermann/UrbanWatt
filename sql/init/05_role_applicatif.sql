-- =====================================================================
-- 05 - Rôle applicatif aux droits minimaux
--
-- Exécuté automatiquement par Docker au premier démarrage de la base.
--
-- Le portail web se connecte avec ce rôle, jamais avec postgres
-- (superutilisateur, qui peut tout lire, tout modifier et tout supprimer).
-- urbanwatt_app peut seulement LIRE ce que le portail affiche :
--   - les stations et les bornes ;
--   - deux colonnes des incidents, pour compter les incidents ouverts ;
--   - trois colonnes des sessions, pour l'activité des bornes.
-- Il n'a aucun accès aux clients, aux véhicules ni aux paiements, et ne
-- peut rien modifier ni supprimer.
--
-- Le mot de passe n'est pas écrit ici : il vient de la variable
-- APP_DB_PASSWORD de infra/.env, transmise au conteneur par
-- infra/docker-compose.yaml.
-- =====================================================================

-- Lit la variable d'environnement dans une variable psql
\getenv app_password APP_DB_PASSWORD

CREATE ROLE urbanwatt_app
    LOGIN
    PASSWORD :'app_password'
    CONNECTION LIMIT 20;          -- au plus 20 connexions simultanées

-- Une requête de ce rôle est interrompue au bout de 5 secondes :
-- une requête trop lourde ne peut pas bloquer la base.
ALTER ROLE urbanwatt_app SET statement_timeout = '5s';

-- Par défaut, n'importe quel rôle peut se connecter à n'importe quelle
-- base (droit accordé à PUBLIC). On retire ce droit, puis on ne
-- l'accorde qu'au rôle applicatif. (:"DBNAME" = nom de la base courante.)
REVOKE ALL ON DATABASE :"DBNAME" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"DBNAME" TO urbanwatt_app;

-- Accès au schéma, puis lecture seule de ce que le portail affiche
GRANT USAGE ON SCHEMA urbanwatt TO urbanwatt_app;
GRANT SELECT ON urbanwatt.stations, urbanwatt.bornes TO urbanwatt_app;

-- Incidents : seulement de quoi compter les incidents ouverts par borne.
-- La description et les dates restent inaccessibles.
GRANT SELECT (id_borne, statut) ON urbanwatt.incidents TO urbanwatt_app;

-- Sessions : seulement de quoi calculer l'activité d'une borne (nombre de
-- recharges, énergie délivrée, dernière recharge). La colonne id_vehicule
-- n'est pas accordée : le portail ne peut pas savoir quel véhicule, donc
-- quel client, a rechargé.
GRANT SELECT (id_borne, debut_session, energie_kwh)
    ON urbanwatt.sessions_recharge TO urbanwatt_app;
