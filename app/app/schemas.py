"""Modèles de réponse de l'API : ils décrivent le JSON renvoyé et alimentent la documentation Swagger."""

from datetime import date, datetime

from pydantic import BaseModel


class Erreur(BaseModel):
    detail: str


class Station(BaseModel):
    id_station: int
    code_station: str
    nom_station: str
    ville: str
    adresse: str
    date_ouverture: date
    nb_bornes: int
    bornes_disponibles: int
    bornes_maintenance: int
    bornes_hors_service: int
    puissance_totale_kw: float
    puissance_max_kw: float
    incidents_ouverts: int


class StationDetail(Station):
    bornes_ccs: int
    bornes_type2: int
    nb_sessions: int
    energie_kwh: float
    derniere_session: datetime | None


class Borne(BaseModel):
    id_borne: int
    code_borne: str
    puissance_kw: float
    connecteur: str
    etat: str
    incidents_ouverts: int
    nb_sessions: int
    energie_kwh: float
    derniere_session: datetime | None


class Statistiques(BaseModel):
    nb_stations: int
    nb_villes: int
    nb_bornes: int
    bornes_disponibles: int
    bornes_maintenance: int
    bornes_hors_service: int
    bornes_ccs: int
    bornes_type2: int
    puissance_installee_kw: float
    incidents_ouverts: int
