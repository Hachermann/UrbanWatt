"""Configuration de l'application, lue dans le fichier .env (ou les variables d'environnement)."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Connexion PostgreSQL avec le rôle applicatif urbanwatt_app (lecture seule).
    # Aucun mot de passe dans le code : il est fourni par DATABASE_URL (fichier .env)
    # ou par la variable PGPASSWORD (lancement avec Docker Compose).
    database_url: str = "postgresql://urbanwatt_app@localhost:5432/UrbanWatt"


settings = Settings()
