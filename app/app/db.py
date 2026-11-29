"""Accès à la base PostgreSQL : un pool de connexions partagé par toute l'API."""

from typing import Any

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app.config import settings

pool = ConnectionPool(
    conninfo=settings.database_url,
    min_size=1,
    max_size=10,
    timeout=5,  # au-delà, PoolTimeout -> 503, avant le délai de 8 s de l'interface
    # Vérifie chaque connexion avant usage : après un redémarrage de PostgreSQL,
    # les connexions mortes sont remplacées au lieu de provoquer une erreur.
    check=ConnectionPool.check_connection,
    open=False,
    kwargs={
        "connect_timeout": 3,
        "row_factory": dict_row,
        "autocommit": True,
        # Défense en profondeur : transactions en lecture seule et requêtes limitées à 5 s
        "options": "-c default_transaction_read_only=on -c statement_timeout=5000",
    },
)


def fetch_all(sql: str, params: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    """Exécute une requête paramétrée et renvoie toutes les lignes."""
    with pool.connection() as conn:
        return conn.execute(sql, params or {}).fetchall()


def fetch_one(sql: str, params: dict[str, Any] | None = None) -> dict[str, Any] | None:
    """Exécute une requête paramétrée et renvoie la première ligne (ou None)."""
    with pool.connection() as conn:
        return conn.execute(sql, params or {}).fetchone()
