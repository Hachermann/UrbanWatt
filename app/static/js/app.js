/* =====================================================================
   UrbanWatt : page « stations puis bornes »
   1. Charge les statistiques du réseau et la liste des stations.
   2. Au choix d'une station, charge son détail et ses bornes.
   Chaque zone gère ses propres erreurs : une panne sur l'une ne bloque
   pas les autres, et l'utilisateur peut toujours réessayer.
   ===================================================================== */

import { ErreurApi, lireApi } from "./api.js";

const ETATS = { disponible: "Disponible", maintenance: "En maintenance", hors_service: "Hors service" };
const ETATS_COMPTES = {           // libellé après un nombre : « 1 disponible », « 557 disponibles »
  disponible: (n) => (n > 1 ? "disponibles" : "disponible"),
  maintenance: () => "en maintenance",
  hors_service: () => "hors service",
};
const ORDRE_ETATS = ["disponible", "maintenance", "hors_service"];
const INTERVALLE_SANTE_MS = 30000;

const zones = {
  etatApi: document.getElementById("etat-api"),
  horsLigne: document.getElementById("bandeau-hors-ligne"),
  statistiques: document.getElementById("statistiques"),
  stations: document.getElementById("stations-contenu"),
  listeStations: document.getElementById("liste-stations"),
  detail: document.getElementById("detail"),
};
const detailVide = zones.detail.innerHTML;
const titreDocument = document.title;

let controleurDetail = null;   // annule le chargement précédent quand on change de station
let stationsChargees = false;
let statistiquesChargees = false;

/* --- Formatage (français) ---------------------------------------------- */

const espaces = (texte) => texte.replace(/ /g, " ");
const entier = (n) => espaces(new Intl.NumberFormat("fr-FR").format(n));
const decimal1 = (n) => espaces(new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(n));
const puissance = (kw) => (kw >= 1000 ? `${decimal1(kw / 1000)} MW` : `${entier(Math.round(kw))} kW`);
const energie = (kwh) => (kwh >= 1000 ? `${decimal1(kwh / 1000)} MWh` : `${entier(Math.round(kwh))} kWh`);
const connecteur = (c) => (c === "Type2" ? "Type 2" : c);
const pluriel = (n, singulier, plurielForme = `${singulier}s`) => `${entier(n)} ${n > 1 ? plurielForme : singulier}`;

function dateLongue(isoDate) {
  const [a, m, j] = isoDate.split("-").map(Number); // date seule : pas de décalage de fuseau
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(a, m - 1, j));
}

function dateHeureCourte(isoDateHeure) {
  if (!isoDateHeure) return "Aucune";
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    .format(new Date(isoDateHeure)).replace(" ", " à ");
}

function dateHeure(isoDateHeure) {
  if (!isoDateHeure) return "Aucune";
  const d = new Date(isoDateHeure);
  const jour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(d);
  const heure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(d);
  return `${jour} à ${heure}`;
}

/* --- Construction du DOM (textContent uniquement : aucune injection HTML) -- */

function h(balise, attributs = {}, ...enfants) {
  const el = document.createElement(balise);
  for (const [cle, valeur] of Object.entries(attributs)) {
    if (valeur == null || valeur === false) continue;
    if (cle === "class") el.className = valeur;
    else if (cle.startsWith("on")) el.addEventListener(cle.slice(2), valeur);
    else el.setAttribute(cle, valeur === true ? "" : valeur);
  }
  for (const enfant of enfants.flat()) {
    if (enfant == null || enfant === false) continue;
    el.append(enfant instanceof Node ? enfant : String(enfant));
  }
  return el;
}

function pictogramme(classe) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  if (classe) svg.setAttribute("class", classe);
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", "/img/pictogramme.svg#borne");
  svg.append(use);
  return svg;
}

const voyant = (etat) => h("span", { class: `voyant voyant--${etat}`, "aria-hidden": "true" });

/** Barre segmentée + légende : répartition des bornes par état. */
function repartitionParc(parc) {
  const valeurs = {
    disponible: parc.bornes_disponibles,
    maintenance: parc.bornes_maintenance,
    hors_service: parc.bornes_hors_service,
  };
  const total = ORDRE_ETATS.reduce((somme, etat) => somme + valeurs[etat], 0);
  const barre = h("div", {
    class: "repartition", role: "img",
    "aria-label": ORDRE_ETATS.map((etat) => `${entier(valeurs[etat])} ${ETATS_COMPTES[etat](valeurs[etat])}`).join(", "),
  });
  for (const etat of ORDRE_ETATS) {
    if (!valeurs[etat]) continue;
    const part = h("span", { class: `repartition__part repartition__part--${etat}` });
    part.style.flexGrow = String(valeurs[etat]);
    barre.append(part);
  }
  const legende = h("ul", { class: "legende" },
    ORDRE_ETATS.map((etat) => h("li", {}, voyant(etat), h("strong", { class: "chiffres" }, entier(valeurs[etat])),
      ` ${ETATS_COMPTES[etat](valeurs[etat])}`, total ? h("span", {}, ` (${Math.round((valeurs[etat] / total) * 100)} %)`) : null)));
  return [barre, legende];
}

/* --- Erreurs ------------------------------------------------------------- */

function blocErreur(erreur, { reessayer, retour } = {}) {
  if (["reseau", "delai", "base"].includes(erreur?.type)) verifierSante(); // met à jour l'indicateur du haut tout de suite
  if (!(erreur instanceof ErreurApi)) {
    console.error(erreur);
    erreur = new ErreurApi("serveur", "Erreur inattendue dans la page",
      "Un problème imprévu a empêché l'affichage. Rechargez la page ; si le problème persiste, consultez la console du navigateur.");
  }
  const actions = h("div", { class: "erreur__actions" });
  if (reessayer && erreur.reessayable) {
    const bouton = h("button", { class: "bouton", type: "button" }, "Réessayer");
    bouton.addEventListener("click", () => {
      bouton.disabled = true;
      bouton.textContent = "Nouvel essai…";
      reessayer();
    });
    actions.append(bouton);
  }
  if (retour) actions.append(retour);
  return h("div", { class: "erreur", role: "alert" },
    h("p", { class: "erreur__titre" }, erreur.titre),
    h("p", { class: "erreur__texte" }, erreur.message),
    erreur.statut ? h("p", { class: "erreur__code" }, `Code HTTP ${erreur.statut}`) : null,
    actions.childElementCount ? actions : null);
}

/* --- État de l'API (barre du haut) -------------------------------------- */

async function verifierSante() {
  const texte = zones.etatApi.querySelector(".etat-api__texte");
  try {
    await lireApi("/api/sante");
    zones.etatApi.dataset.etat = "ok";
    texte.textContent = "API en ligne";
  } catch (erreur) {
    zones.etatApi.dataset.etat = "erreur";
    texte.textContent = erreur.type === "base" ? "Base de données indisponible" : "API injoignable";
  }
}

/* --- Statistiques du réseau --------------------------------------------- */

async function chargerStatistiques() {
  zones.statistiques.setAttribute("aria-busy", "true");
  const titre = zones.statistiques.querySelector("h2");
  try {
    const s = await lireApi("/api/statistiques");
    const chiffre = (libelle, valeur, note, classe = "") =>
      h("div", { class: `chiffre-cle ${classe}` },
        h("dt", {}, libelle),
        h("dd", {}, valeur, note ? h("span", { class: "chiffre-cle__note" }, note) : null));
    zones.statistiques.replaceChildren(titre, h("dl", { class: "chiffres-cles" },
      chiffre("Stations", entier(s.nb_stations), `dans ${pluriel(s.nb_villes, "ville")}`),
      chiffre("Bornes", entier(s.nb_bornes), `${entier(s.bornes_ccs)} CCS, ${entier(s.bornes_type2)} Type 2`),
      chiffre("Puissance installée", puissance(s.puissance_installee_kw), "sur l'ensemble du réseau"),
      chiffre("Incidents ouverts", entier(s.incidents_ouverts), "en attente de résolution"),
      h("div", { class: "chiffre-cle chiffre-cle--parc" },
        h("dt", {}, "État des bornes"), h("dd", {}, ...repartitionParc(s)))));
    statistiquesChargees = true;
  } catch (erreur) {
    zones.statistiques.replaceChildren(titre, blocErreur(erreur, { reessayer: chargerStatistiques }));
  } finally {
    zones.statistiques.setAttribute("aria-busy", "false");
  }
}

/* --- Liste des stations ------------------------------------------------- */

function voyantsStation(station) {
  const conteneur = h("span", { class: "station-lien__voyants" });
  const nombres = { disponible: station.bornes_disponibles, maintenance: station.bornes_maintenance, hors_service: station.bornes_hors_service };
  for (const etat of ORDRE_ETATS) for (let i = 0; i < nombres[etat]; i++) conteneur.append(voyant(etat));
  const resume = ORDRE_ETATS.filter((etat) => nombres[etat]).map((etat) => `${nombres[etat]} ${ETATS_COMPTES[etat](nombres[etat])}`);
  conteneur.append(h("span", { class: "visuellement-masque" },
    `${pluriel(station.nb_bornes, "borne")}${resume.length ? ` : ${resume.join(", ")}` : ""}`));
  return conteneur;
}

async function chargerStations() {
  zones.stations.setAttribute("aria-busy", "true");
  try {
    const stations = await lireApi("/api/stations");
    if (!stations.length) {
      zones.stations.replaceChildren(h("p", { class: "chargement" }, "Aucune station n'est encore enregistrée dans la base."));
      return;
    }
    const parVille = new Map(); // stations déjà triées par ville par l'API
    for (const s of stations) {
      if (!parVille.has(s.ville)) parVille.set(s.ville, []);
      parVille.get(s.ville).push(s);
    }
    zones.stations.replaceChildren(...[...parVille].map(([ville, liste]) =>
      h("section", { class: "ville", "aria-label": ville },
        h("h3", { class: "ville__nom" }, ville),
        h("ul", {}, liste.map((s) => h("li", {},
          h("a", { class: "station-lien", href: `?station=${s.id_station}`, "data-id": s.id_station },
            h("span", { class: "station-lien__nom" }, s.nom_station),
            h("span", { class: "station-lien__code" }, s.code_station),
            voyantsStation(s))))))));
    stationsChargees = true;
    marquerSelection(idDepuisUrl());
  } catch (erreur) {
    zones.stations.replaceChildren(blocErreur(erreur, { reessayer: chargerStations }));
  } finally {
    zones.stations.setAttribute("aria-busy", "false");
  }
}

function marquerSelection(id) {
  for (const lien of zones.stations.querySelectorAll(".station-lien")) {
    if (lien.dataset.id === String(id)) {
      lien.setAttribute("aria-current", "true");
      rendreVisibleDansListe(lien);
    } else {
      lien.removeAttribute("aria-current");
    }
  }
}

/** Fait défiler la liste (et elle seule) pour montrer la station choisie, par exemple après un lien direct. */
function rendreVisibleDansListe(lien) {
  const liste = zones.listeStations;
  if (liste.scrollHeight <= liste.clientHeight) return;
  const haut = lien.getBoundingClientRect().top - liste.getBoundingClientRect().top + liste.scrollTop;
  const enTete = lien.closest(".ville")?.querySelector(".ville__nom")?.offsetHeight ?? 0;
  if (haut - enTete < liste.scrollTop || haut + lien.offsetHeight > liste.scrollTop + liste.clientHeight) {
    liste.scrollTop = haut - enTete - liste.clientHeight / 3;
  }
}

/* --- Détail d'une station et de ses bornes ------------------------------ */

function rendreDetail(station, bornes) {
  const mesure = (libelle, valeur) => h("div", { class: "mesure" }, h("dt", {}, libelle), h("dd", {}, valeur));
  const connecteurs = [
    station.bornes_ccs ? `${entier(station.bornes_ccs)} CCS` : null,
    station.bornes_type2 ? `${entier(station.bornes_type2)} Type 2` : null,
  ].filter(Boolean).join(", ") || "Aucun";

  const tableau = bornes.length
    ? h("div", { class: "tableau-defilant" },
      h("table", {},
        h("caption", { class: "visuellement-masque" }, `Bornes de la station ${station.nom_station}`),
        h("thead", {}, h("tr", {},
          h("th", { scope: "col" }, "Borne"),
          h("th", { scope: "col", class: "nombre" }, "Puissance"),
          h("th", { scope: "col" }, "Connecteur"),
          h("th", { scope: "col" }, "État"),
          h("th", { scope: "col", class: "nombre" }, "Incidents ouverts"),
          h("th", { scope: "col", class: "nombre" }, "Recharges"),
          h("th", { scope: "col", class: "nombre" }, "Énergie délivrée"),
          h("th", { scope: "col" }, "Dernière recharge"))),
        h("tbody", {}, bornes.map((b) => h("tr", {},
          h("th", { scope: "row" }, b.code_borne),
          h("td", { class: "nombre" }, puissance(b.puissance_kw)),
          h("td", {}, connecteur(b.connecteur)),
          h("td", {}, h("span", { class: "etat" }, voyant(b.etat), ETATS[b.etat] ?? b.etat)),
          h("td", { class: "nombre" }, entier(b.incidents_ouverts)),
          h("td", { class: "nombre" }, entier(b.nb_sessions)),
          h("td", { class: "nombre" }, energie(b.energie_kwh)),
          h("td", { class: b.derniere_session ? "" : "discret" }, dateHeureCourte(b.derniere_session)))))))
    : h("p", { class: "vide" }, "Cette station n'a encore aucune borne.");

  zones.detail.replaceChildren(
    h("header", { class: "panneau" },
      h("div", { class: "panneau__cartouche" }, pictogramme()),
      h("div", {},
        h("h2", { class: "panneau__nom", id: "titre-detail" }, station.nom_station),
        h("p", { class: "panneau__ville" }, `${station.ville}, ${station.code_station}`))),
    h("div", { class: "fiche" },
      h("p", { class: "fiche__adresse" }, h("strong", {}, station.adresse), `. Ouverte le ${dateLongue(station.date_ouverture)}.`),
      h("dl", { class: "mesures" },
        mesure("Bornes", entier(station.nb_bornes)),
        mesure("Puissance installée", puissance(station.puissance_totale_kw)),
        mesure("Borne la plus puissante", puissance(station.puissance_max_kw)),
        mesure("Connecteurs", connecteurs),
        mesure("Recharges", entier(station.nb_sessions)),
        mesure("Énergie délivrée", energie(station.energie_kwh)),
        mesure("Dernière recharge", dateHeure(station.derniere_session)),
        mesure("Incidents ouverts", entier(station.incidents_ouverts))),
      h("div", { class: "fiche__parc" }, h("p", { class: "discret" }, "État des bornes"), ...repartitionParc(station))),
    h("section", { class: "bornes", "aria-labelledby": "titre-bornes" },
      h("h3", { class: "bornes__titre", id: "titre-bornes" }, pluriel(bornes.length, "borne")),
      tableau));
}

async function afficherStation(id, { defiler = false } = {}) {
  controleurDetail?.abort();
  controleurDetail = new AbortController();
  const { signal } = controleurDetail;

  marquerSelection(id);
  zones.detail.setAttribute("aria-busy", "true"); // garde l'affichage précédent, estompé
  try {
    const chemin = `/api/stations/${encodeURIComponent(id)}`;
    const [station, bornes] = await Promise.all([
      lireApi(chemin, { signal }),
      lireApi(`${chemin}/bornes`, { signal }),
    ]);
    rendreDetail(station, bornes);
    document.title = `${station.nom_station} – UrbanWatt`;
  } catch (erreur) {
    if (erreur.type === "annulee") return; // une autre station a été choisie entre-temps
    const retour = h("a", { class: "bouton", href: "/" }, "Revenir à la liste");
    retour.addEventListener("click", (evt) => { evt.preventDefault(); naviguer(null); zones.listeStations.focus(); });
    const titre = erreur.type === "introuvable" ? "Station introuvable" : `Impossible d'afficher la station ${id}`;
    zones.detail.replaceChildren(
      h("h2", { class: "visuellement-masque", id: "titre-detail" }, titre),
      blocErreur(erreur.type === "introuvable" ? new ErreurApi(erreur.type, titre,
        `${erreur.message}. Elle a peut-être été supprimée, ou le lien est erroné. Choisissez une station dans la liste.`,
        { statut: erreur.statut, reessayable: false }) : erreur,
      { reessayer: () => afficherStation(id), retour }));
    document.title = titreDocument;
  } finally {
    if (!signal.aborted) zones.detail.setAttribute("aria-busy", "false");
  }
  if (defiler && window.matchMedia("(max-width: 860px)").matches) {
    zones.detail.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

/* --- Navigation (?station=ID, boutons précédent / suivant) ---------------- */

function idDepuisUrl() {
  return new URLSearchParams(location.search).get("station");
}

function naviguer(id, { defiler = false } = {}) {
  const url = id == null ? location.pathname : `?station=${encodeURIComponent(id)}`;
  history.pushState({ station: id }, "", url);
  afficherDepuisUrl({ defiler });
}

function afficherDepuisUrl({ defiler = false } = {}) {
  const id = idDepuisUrl();
  if (id == null || id === "") {
    controleurDetail?.abort();
    marquerSelection(null);
    zones.detail.innerHTML = detailVide; // contenu statique d'origine, sans donnée externe
    zones.detail.setAttribute("aria-busy", "false");
    document.title = titreDocument;
    return;
  }
  afficherStation(id, { defiler });
}

zones.stations.addEventListener("click", (evt) => {
  const lien = evt.target.closest(".station-lien");
  if (!lien || evt.ctrlKey || evt.metaKey || evt.shiftKey || evt.button !== 0) return;
  evt.preventDefault();
  if (lien.dataset.id !== idDepuisUrl()) naviguer(lien.dataset.id, { defiler: true });
});

window.addEventListener("popstate", () => afficherDepuisUrl());

/* --- Connexion réseau ---------------------------------------------------- */

function mettreAJourConnexion() {
  zones.horsLigne.hidden = navigator.onLine;
  if (navigator.onLine) {
    verifierSante();
    if (!statistiquesChargees) chargerStatistiques();
    if (!stationsChargees) chargerStations();
  }
}
window.addEventListener("online", mettreAJourConnexion);
window.addEventListener("offline", mettreAJourConnexion);

/* --- Démarrage ----------------------------------------------------------- */

zones.horsLigne.hidden = navigator.onLine;
verifierSante();
setInterval(verifierSante, INTERVALLE_SANTE_MS);
chargerStatistiques();
chargerStations();
afficherDepuisUrl();
