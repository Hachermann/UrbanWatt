-- =====================================================================
-- 02 - Vérifications après import
--
-- Utilisation : dans pgAdmin, Query Tool sur la base UrbanWatt, puis F5.
-- Le script est en lecture seule. Il renvoie un seul tableau, avec une
-- ligne par contrôle :
--
--   controle : ce qui est vérifié
--   attendu  : valeur attendue (« >= 1 » : au moins une ligne)
--   obtenu   : valeur mesurée dans la base
--   verdict  : OK ou ECHEC
--
-- Trois familles de contrôles, demandées par le sujet :
--   1. le nombre de lignes de chaque table (volumétrie annoncée) ;
--   2. la cohérence des références : aucune ligne ne pointe vers une
--      ligne parente inexistante ;
--   3. la présence des trois statuts de session.
--
-- Contrôles complémentaires (règles métier, dates, chevauchements) :
-- sql/check_integrite_donnees.sql.
-- =====================================================================

WITH controles (num, famille, controle, attendu_min, attendu_max, obtenu) AS (

-- ---------------------------------------------------------------------
-- 1. Volumétrie : nombre de lignes annoncé par le sujet
-- ---------------------------------------------------------------------
          SELECT  1, '1. Volumétrie', 'Lignes dans stations',          120,    120,    (SELECT count(*) FROM urbanwatt.stations)
UNION ALL SELECT  2, '1. Volumétrie', 'Lignes dans bornes',            600,    600,    (SELECT count(*) FROM urbanwatt.bornes)
UNION ALL SELECT  3, '1. Volumétrie', 'Lignes dans clients',           15000,  15000,  (SELECT count(*) FROM urbanwatt.clients)
UNION ALL SELECT  4, '1. Volumétrie', 'Lignes dans vehicules',         18000,  18000,  (SELECT count(*) FROM urbanwatt.vehicules)
UNION ALL SELECT  5, '1. Volumétrie', 'Lignes dans sessions_recharge', 250000, 250000, (SELECT count(*) FROM urbanwatt.sessions_recharge)
UNION ALL SELECT  6, '1. Volumétrie', 'Lignes dans paiements',         217300, 217300, (SELECT count(*) FROM urbanwatt.paiements)
UNION ALL SELECT  7, '1. Volumétrie', 'Lignes dans incidents',         5000,   5000,   (SELECT count(*) FROM urbanwatt.incidents)
UNION ALL SELECT  8, '1. Volumétrie', 'Lignes dans techniciens',       120,    120,    (SELECT count(*) FROM urbanwatt.techniciens)
UNION ALL SELECT  9, '1. Volumétrie', 'Lignes dans interventions',     4162,   4162,   (SELECT count(*) FROM urbanwatt.interventions)

-- ---------------------------------------------------------------------
-- 2. Références : lignes « orphelines » (clé étrangère sans parent)
--    Les clés étrangères l'interdisent déjà ; ces contrôles le prouvent
--    sur les données réellement importées.
-- ---------------------------------------------------------------------
UNION ALL SELECT 20, '2. Références', 'Clés étrangères déclarées dans le schéma', 8, 8,
  (SELECT count(*) FROM pg_constraint c
     JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE n.nspname = 'urbanwatt' AND c.contype = 'f')
UNION ALL SELECT 21, '2. Références', 'Bornes sans station', 0, 0,
  (SELECT count(*) FROM urbanwatt.bornes b
    WHERE NOT EXISTS (SELECT 1 FROM urbanwatt.stations st WHERE st.id_station = b.id_station))
UNION ALL SELECT 22, '2. Références', 'Véhicules sans client', 0, 0,
  (SELECT count(*) FROM urbanwatt.vehicules v
    WHERE NOT EXISTS (SELECT 1 FROM urbanwatt.clients c WHERE c.id_client = v.id_client))
UNION ALL SELECT 23, '2. Références', 'Sessions sans borne', 0, 0,
  (SELECT count(*) FROM urbanwatt.sessions_recharge s
    WHERE NOT EXISTS (SELECT 1 FROM urbanwatt.bornes b WHERE b.id_borne = s.id_borne))
UNION ALL SELECT 24, '2. Références', 'Sessions sans véhicule', 0, 0,
  (SELECT count(*) FROM urbanwatt.sessions_recharge s
    WHERE NOT EXISTS (SELECT 1 FROM urbanwatt.vehicules v WHERE v.id_vehicule = s.id_vehicule))
UNION ALL SELECT 25, '2. Références', 'Paiements sans session', 0, 0,
  (SELECT count(*) FROM urbanwatt.paiements p
    WHERE NOT EXISTS (SELECT 1 FROM urbanwatt.sessions_recharge s WHERE s.id_session = p.id_session))
UNION ALL SELECT 26, '2. Références', 'Incidents sans borne', 0, 0,
  (SELECT count(*) FROM urbanwatt.incidents i
    WHERE NOT EXISTS (SELECT 1 FROM urbanwatt.bornes b WHERE b.id_borne = i.id_borne))
UNION ALL SELECT 27, '2. Références', 'Interventions sans incident', 0, 0,
  (SELECT count(*) FROM urbanwatt.interventions it
    WHERE NOT EXISTS (SELECT 1 FROM urbanwatt.incidents i WHERE i.id_incident = it.id_incident))
UNION ALL SELECT 28, '2. Références', 'Interventions sans technicien', 0, 0,
  (SELECT count(*) FROM urbanwatt.interventions it
    WHERE NOT EXISTS (SELECT 1 FROM urbanwatt.techniciens t WHERE t.id_technicien = it.id_technicien))
UNION ALL SELECT 29, '2. Références', 'Sessions avec plus d''un paiement', 0, 0,
  (SELECT count(*) FROM (SELECT id_session FROM urbanwatt.paiements
                          GROUP BY id_session HAVING count(*) > 1) d)

-- ---------------------------------------------------------------------
-- 3. Statuts de session : les trois statuts sont présents, et aucun autre
-- ---------------------------------------------------------------------
UNION ALL SELECT 40, '3. Statuts', 'Sessions au statut terminee', 1, NULL,
  (SELECT count(*) FROM urbanwatt.sessions_recharge WHERE statut = 'terminee')
UNION ALL SELECT 41, '3. Statuts', 'Sessions au statut interrompue', 1, NULL,
  (SELECT count(*) FROM urbanwatt.sessions_recharge WHERE statut = 'interrompue')
UNION ALL SELECT 42, '3. Statuts', 'Sessions au statut annulee', 1, NULL,
  (SELECT count(*) FROM urbanwatt.sessions_recharge WHERE statut = 'annulee')
UNION ALL SELECT 43, '3. Statuts', 'Sessions avec un autre statut', 0, 0,
  (SELECT count(*) FROM urbanwatt.sessions_recharge
    WHERE statut NOT IN ('terminee', 'interrompue', 'annulee'))
UNION ALL SELECT 44, '3. Statuts', 'Sessions annulées avec une fin, une énergie ou un coût', 0, 0,
  (SELECT count(*) FROM urbanwatt.sessions_recharge
    WHERE statut = 'annulee'
      AND (fin_session IS NOT NULL OR energie_kwh IS NOT NULL OR cout_eur IS NOT NULL))
)
SELECT num,
       famille,
       controle,
       CASE WHEN attendu_max IS NULL THEN '>= ' || attendu_min
            ELSE attendu_min::text END                       AS attendu,
       obtenu,
       CASE WHEN obtenu >= attendu_min
             AND (attendu_max IS NULL OR obtenu <= attendu_max)
            THEN 'OK' ELSE 'ECHEC' END                       AS verdict
FROM controles
ORDER BY num;
