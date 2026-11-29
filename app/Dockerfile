# Image du portail UrbanWatt (API FastAPI + interface web)
FROM python:3.12-slim

# Pas de fichiers .pyc, journaux affichés immédiatement
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /srv/portail

# Dépendances d'abord : cette couche reste en cache tant que requirements.txt ne change pas
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app/ app/
COPY static/ static/

# Le portail ne tourne pas en root : un utilisateur dédié, sans privilèges
RUN useradd --create-home --uid 10001 portail
USER portail

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
