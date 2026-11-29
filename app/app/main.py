"""Point d'entrée de l'API UrbanWatt. Lancement : uvicorn app.main:app --reload"""

import logging
from contextlib import asynccontextmanager
from pathlib import Path

import psycopg
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from psycopg_pool import PoolTimeout

from app.db import fetch_one, pool
from app.routers import stations

DOSSIER_STATIC = Path(__file__).resolve().parent.parent / "static"
journal = logging.getLogger("urbanwatt")


@asynccontextmanager
async def lifespan(_: FastAPI):
    pool.open(wait=False)  # l'API démarre même si la base est momentanément injoignable
    yield
    pool.close()


app = FastAPI(
    title="API UrbanWatt",
    description="Stations et bornes du réseau de recharge UrbanWatt.",
    version="1.0.0",
    lifespan=lifespan,
)


# --- En-têtes de sécurité -----------------------------------------------------

@app.middleware("http")
async def entetes_securite(request: Request, call_next):
    reponse = await call_next(request)
    reponse.headers["X-Content-Type-Options"] = "nosniff"
    reponse.headers["X-Frame-Options"] = "DENY"
    reponse.headers["Referrer-Policy"] = "no-referrer"
    # La documentation Swagger charge ses scripts depuis un CDN : pas de CSP stricte sur ces pages
    if not request.url.path.startswith(("/docs", "/redoc", "/openapi.json")):
        reponse.headers["Content-Security-Policy"] = (
            "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; "
            "frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
        )
    return reponse


# --- Erreurs : toujours une réponse JSON {"detail": "..."} lisible ---------------

MESSAGES_VALIDATION = {
    "int_parsing": "doit être un nombre entier",
    "greater_than_equal": "doit être supérieur ou égal à {ge}",
    "less_than_equal": "doit être inférieur ou égal à {le}",
}


@app.exception_handler(RequestValidationError)
async def parametre_invalide(_: Request, exc: RequestValidationError):
    erreur = exc.errors()[0]
    champ = erreur["loc"][-1]
    modele = MESSAGES_VALIDATION.get(erreur["type"])
    explication = modele.format(**erreur.get("ctx", {})) if modele else erreur["msg"]
    return JSONResponse(status_code=422, content={"detail": f"Paramètre « {champ} » invalide : {explication}"})


@app.exception_handler(psycopg.OperationalError)
@app.exception_handler(PoolTimeout)
async def base_indisponible(_: Request, exc: Exception):
    journal.error("Base de données injoignable : %s", exc)
    return JSONResponse(status_code=503, content={"detail": "Base de données indisponible"})


@app.exception_handler(psycopg.Error)
async def erreur_base(_: Request, exc: psycopg.Error):
    journal.error("Erreur SQL : %s", exc)
    return JSONResponse(status_code=500, content={"detail": "Erreur de la base de données"})


# --- Routes ---------------------------------------------------------------------

@app.get("/api/sante", tags=["Supervision"], summary="État de l'API et de la base")
def sante():
    fetch_one("SELECT 1")
    return {"api": "ok", "base_de_donnees": "ok"}


app.include_router(stations.router)


@app.api_route("/api/{chemin:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"], include_in_schema=False)
def route_inconnue(chemin: str):
    return JSONResponse(status_code=404, content={"detail": f"Route /api/{chemin} inconnue"})


# Interface web : fichiers statiques servis à la racine (à monter après les routes de l'API)
app.mount("/", StaticFiles(directory=DOSSIER_STATIC, html=True), name="interface")
