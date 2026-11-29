/* =====================================================================
   Appels à l'API UrbanWatt, avec une gestion explicite des erreurs.
   Chaque échec est converti en ErreurApi, qui porte un type, un titre
   et un message lisibles par l'utilisateur.
   ===================================================================== */

const DELAI_MAX_MS = 8000;

export class ErreurApi extends Error {
  /**
   * @param {string} type  reseau | delai | introuvable | invalide | base | serveur | format | annulee
   * @param {string} titre Titre court affiché à l'utilisateur
   * @param {string} message Explication et piste de résolution
   * @param {{statut?: number|null, reessayable?: boolean}} options
   */
  constructor(type, titre, message, { statut = null, reessayable = true } = {}) {
    super(message);
    this.name = "ErreurApi";
    this.type = type;
    this.titre = titre;
    this.statut = statut;
    this.reessayable = reessayable;
  }
}

function erreurDepuisReponse(statut, detail) {
  switch (statut) {
    case 404:
      return new ErreurApi("introuvable", "Élément introuvable",
        detail || "La ressource demandée n'existe pas.", { statut, reessayable: false });
    case 422:
      return new ErreurApi("invalide", "Requête invalide",
        detail || "Un paramètre envoyé à l'API n'est pas valide.", { statut, reessayable: false });
    case 503:
      return new ErreurApi("base", "Base de données indisponible",
        "L'API fonctionne, mais elle ne parvient pas à joindre PostgreSQL. Vérifiez que le conteneur de la base est démarré, puis réessayez.",
        { statut });
    default:
      return new ErreurApi("serveur", "Erreur du serveur",
        `${detail || "Le serveur a rencontré une erreur."} Réessayez dans quelques instants.`, { statut });
  }
}

/**
 * GET sur l'API et renvoie le JSON.
 * @param {string} chemin ex. "/api/stations"
 * @param {{signal?: AbortSignal}} options signal : pour annuler la requête (changement de station)
 */
export async function lireApi(chemin, { signal } = {}) {
  const controleur = new AbortController();
  const minuteur = setTimeout(() => controleur.abort("delai"), DELAI_MAX_MS);
  const annuler = () => controleur.abort("annulee");
  signal?.addEventListener("abort", annuler, { once: true });

  let reponse;
  try {
    reponse = await fetch(chemin, { headers: { Accept: "application/json" }, signal: controleur.signal });
  } catch {
    if (controleur.signal.reason === "annulee") {
      throw new ErreurApi("annulee", "Requête annulée", "", { reessayable: false });
    }
    if (controleur.signal.reason === "delai") {
      throw new ErreurApi("delai", "Le serveur met trop de temps à répondre",
        `Aucune réponse de l'API après ${DELAI_MAX_MS / 1000} secondes. Le serveur est peut-être surchargé ou bloqué.`);
    }
    throw new ErreurApi("reseau", "Impossible de joindre l'API",
      navigator.onLine
        ? "Le serveur ne répond pas. Vérifiez que l'API UrbanWatt est lancée (uvicorn), puis réessayez."
        : "Votre appareil n'est pas connecté au réseau. Rétablissez la connexion, puis réessayez.");
  } finally {
    clearTimeout(minuteur);
    signal?.removeEventListener("abort", annuler);
  }

  let corps = null;
  try {
    corps = await reponse.json();
  } catch {
    if (reponse.ok) {
      throw new ErreurApi("format", "Réponse inattendue",
        "L'API a renvoyé une réponse illisible. Réessayez ; si le problème persiste, consultez les journaux du serveur.",
        { statut: reponse.status });
    }
  }

  if (!reponse.ok) throw erreurDepuisReponse(reponse.status, corps?.detail);
  return corps;
}
