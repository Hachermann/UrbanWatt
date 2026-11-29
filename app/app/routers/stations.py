"""Stations et bornes du réseau UrbanWatt.

Toutes les requêtes sont paramétrées (%(nom)s) : les valeurs envoyées par le
client ne sont jamais concaténées dans le SQL, ce qui empêche l'injection SQL.
"""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Path

from app.db import fetch_all, fetch_one
from app.schemas import Borne, Erreur, Station, StationDetail, Statistiques

router = APIRouter(prefix="/api", tags=["Stations et bornes"])

IdStation = Annotated[int, Path(ge=1, le=2_147_483_647, description="Identifiant de la station")]

REPONSES_STATION = {
    404: {"model": Erreur, "description": "Station introuvable"},
    422: {"model": Erreur, "description": "Identifiant invalide"},
    503: {"model": Erreur, "description": "Base de données indisponible"},
}

# Bornes et incidents ouverts agrégés par station (une seule lecture de chaque table)
SQL_STATIONS = """
WITH parc AS (
    SELECT id_station,
           count(*)                                       AS nb_bornes,
           count(*) FILTER (WHERE etat = 'disponible')    AS bornes_disponibles,
           count(*) FILTER (WHERE etat = 'maintenance')   AS bornes_maintenance,
           count(*) FILTER (WHERE etat = 'hors_service')  AS bornes_hors_service,
           count(*) FILTER (WHERE connecteur = 'CCS')     AS bornes_ccs,
           count(*) FILTER (WHERE connecteur = 'Type2')   AS bornes_type2,
           sum(puissance_kw)                              AS puissance_totale_kw,
           max(puissance_kw)                              AS puissance_max_kw
    FROM urbanwatt.bornes
    GROUP BY id_station
), incidents AS (
    SELECT b.id_station, count(*) AS incidents_ouverts
    FROM urbanwatt.incidents i
    JOIN urbanwatt.bornes b ON b.id_borne = i.id_borne
    WHERE i.statut = 'ouvert'
    GROUP BY b.id_station
)
SELECT st.id_station, st.code_station, st.nom_station, st.ville, st.adresse, st.date_ouverture,
       coalesce(p.nb_bornes, 0)            AS nb_bornes,
       coalesce(p.bornes_disponibles, 0)   AS bornes_disponibles,
       coalesce(p.bornes_maintenance, 0)   AS bornes_maintenance,
       coalesce(p.bornes_hors_service, 0)  AS bornes_hors_service,
       coalesce(p.bornes_ccs, 0)           AS bornes_ccs,
       coalesce(p.bornes_type2, 0)         AS bornes_type2,
       coalesce(p.puissance_totale_kw, 0)  AS puissance_totale_kw,
       coalesce(p.puissance_max_kw, 0)     AS puissance_max_kw,
       coalesce(i.incidents_ouverts, 0)    AS incidents_ouverts
FROM urbanwatt.stations st
LEFT JOIN parc p      ON p.id_station = st.id_station
LEFT JOIN incidents i ON i.id_station = st.id_station
"""


def station_existe(id_station: int) -> bool:
    return fetch_one(
        "SELECT 1 FROM urbanwatt.stations WHERE id_station = %(id)s", {"id": id_station}
    ) is not None


@router.get("/stations", response_model=list[Station], summary="Liste des stations",
            responses={503: {"model": Erreur, "description": "Base de données indisponible"}})
def lister_stations():
    """Toutes les stations, triées par ville, avec l'état de leurs bornes et leurs incidents ouverts."""
    return fetch_all(SQL_STATIONS + " ORDER BY st.ville, st.nom_station")


@router.get("/stations/{id_station}", response_model=StationDetail, summary="Détail d'une station",
            responses=REPONSES_STATION)
def detail_station(id_station: IdStation):
    """Une station, son parc de bornes et son activité depuis l'ouverture."""
    station = fetch_one(SQL_STATIONS + " WHERE st.id_station = %(id)s", {"id": id_station})
    if station is None:
        raise HTTPException(404, f"Station {id_station} introuvable")
    # Sessions des bornes de la station : index idx_sessions_borne_debut
    activite = fetch_one(
        """SELECT count(*) AS nb_sessions,
                  coalesce(sum(s.energie_kwh), 0) AS energie_kwh,
                  max(s.debut_session) AS derniere_session
           FROM urbanwatt.bornes b
           JOIN urbanwatt.sessions_recharge s ON s.id_borne = b.id_borne
           WHERE b.id_station = %(id)s""",
        {"id": id_station},
    )
    return station | activite


@router.get("/stations/{id_station}/bornes", response_model=list[Borne], summary="Bornes d'une station",
            responses=REPONSES_STATION)
def bornes_station(id_station: IdStation):
    """Les bornes de la station, avec leur état, leurs incidents ouverts et leur activité."""
    if not station_existe(id_station):
        raise HTTPException(404, f"Station {id_station} introuvable")
    return fetch_all(
        """SELECT b.id_borne, b.code_borne, b.puissance_kw, b.connecteur, b.etat,
                  (SELECT count(*) FROM urbanwatt.incidents i
                    WHERE i.id_borne = b.id_borne AND i.statut = 'ouvert') AS incidents_ouverts,
                  a.nb_sessions, a.energie_kwh, a.derniere_session
           FROM urbanwatt.bornes b
           CROSS JOIN LATERAL (
               SELECT count(*) AS nb_sessions,
                      coalesce(sum(energie_kwh), 0) AS energie_kwh,
                      max(debut_session) AS derniere_session
               FROM urbanwatt.sessions_recharge s
               WHERE s.id_borne = b.id_borne) a
           WHERE b.id_station = %(id)s
           ORDER BY b.code_borne""",
        {"id": id_station},
    )


@router.get("/statistiques", response_model=Statistiques, summary="Statistiques du réseau",
            responses={503: {"model": Erreur, "description": "Base de données indisponible"}})
def statistiques():
    """Chiffres clés de l'ensemble du réseau : stations, bornes, puissance installée, incidents."""
    return fetch_one(
        """SELECT (SELECT count(*) FROM urbanwatt.stations)                AS nb_stations,
                  (SELECT count(DISTINCT ville) FROM urbanwatt.stations)   AS nb_villes,
                  count(*)                                       AS nb_bornes,
                  count(*) FILTER (WHERE etat = 'disponible')    AS bornes_disponibles,
                  count(*) FILTER (WHERE etat = 'maintenance')   AS bornes_maintenance,
                  count(*) FILTER (WHERE etat = 'hors_service')  AS bornes_hors_service,
                  count(*) FILTER (WHERE connecteur = 'CCS')     AS bornes_ccs,
                  count(*) FILTER (WHERE connecteur = 'Type2')   AS bornes_type2,
                  coalesce(sum(puissance_kw), 0)                 AS puissance_installee_kw,
                  (SELECT count(*) FROM urbanwatt.incidents WHERE statut = 'ouvert') AS incidents_ouverts
           FROM urbanwatt.bornes"""
    )
