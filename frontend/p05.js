'use strict';
const React = require('react'),
  { createRoot } = require('react-dom/client'),
  Chart = require('chart.js/auto'),
  L = require('leaflet');
require('leaflet/dist/leaflet.css');
const { useState, useEffect, useRef } = React,
  h = React.createElement;
const translations = {
  Température: 'Temperature',
  Humidité: 'Humidity',
  Précipitations: 'Rainfall',
  'Vitesse du vent': 'Wind speed',
  'Direction du vent': 'Wind direction',
  Pression: 'Pressure',
  Simulation: 'Simulation',
  'Saisie manuelle': 'Manual entry',
  'Capteur déclaré': 'Registered sensor',
  Système: 'System',
  'Température élevée': 'High temperature',
  'Fortes précipitations': 'Heavy rainfall',
  'Vent fort': 'Strong wind',
  'Station silencieuse': 'Silent station',
  Sécheresse: 'Drought',
  'Réponse serveur illisible.': 'Invalid server response.',
  'Service indisponible.': 'Service unavailable.',
  Inconnue: 'Unknown',
  Active: 'Active',
  Inactive: 'Inactive',
  'Aucune donnée disponible.': 'No data available.',
  'Courbe de ': 'Chart of ',
  'Pas de mesure pour cette période.': 'No measurements for this period.',
  'Coordonnées de test': 'Test coordinates',
  'Coordonnées référencées': 'Verified coordinates',
  'Aucune mesure': 'No measurement',
  'Carte des stations de l’Adamaoua': 'Map of Adamawa stations',
  'Le réseau météo, à portée de main.': 'The weather network at your fingertips.',
  'Supervision des stations, observations et alertes dans une interface unique.':
    'Monitor stations, observations and alerts in one interface.',
  'ESPACE SÉCURISÉ': 'SECURE AREA',
  Connexion: 'Sign in',
  'Utilisez votre compte administrateur ou observateur.': 'Use your administrator or observer account.',
  'Vérification du serveur…': 'Checking server…',
  'MongoDB et Cassandra connectés.': 'MongoDB and Cassandra connected.',
  'MongoDB ou Cassandra indisponible : vérifiez les connexions du serveur.':
    'MongoDB or Cassandra unavailable: check server connections.',
  'Adresse e-mail': 'Email address',
  'Mot de passe': 'Password',
  'Connexion…': 'Signing in…',
  'Se connecter': 'Sign in',
  'Rapport PDF et présentation PowerPoint': 'PDF report and PowerPoint presentation',
  'Prototype académique · Cassandra + MongoDB · P05': 'Academic prototype · Cassandra + MongoDB · P05',
  'Mois UTC': 'UTC month',
  'Calcul…': 'Calculating…',
  Origine: 'Source',
  Mesures: 'Measurements',
  'Cumul pluie mm': 'Total rainfall mm',
  'Température moyenne °C': 'Average temperature °C',
  'Humidité moyenne %': 'Average humidity %',
  'Horodatage UTC': 'UTC timestamp',
  'Température °C': 'Temperature °C',
  'Humidité %': 'Humidity %',
  'Pluie mm': 'Rainfall mm',
  'Vent km/h': 'Wind km/h',
  Département: 'Department',
  'Dernière mesure': 'Latest measurement',
  'Cumul mm': 'Total mm',
  'Moyenne °C': 'Average °C',
  Valeur: 'Value',
  'Silence (min)': 'Silence (min)',
  Jamais: 'Never',
  'Jour UTC': 'UTC day',
  'Nombre de mesures': 'Measurement count',
  'Moyenne glissante 7j °C': '7-day rolling average °C',
  'Pluie 7j mm': '7-day rainfall mm',
  Statut: 'Status',
  Alertes: 'Alerts',
  'Réplication : ': 'Replication: ',
  Nœud: 'Node',
  État: 'State',
  Jetons: 'Tokens',
  'RF=3 : R=2, W=2, R+W=4 > N=3. Ajouter un quatrième nœud ne change pas RF. Comparez les sorties réelles nodetool ring et status.':
    'RF=3: R=2, W=2, R+W=4 > N=3. Adding a fourth node does not change RF. Compare actual nodetool ring and status output.',
  'Démonstration LWW réussie': 'LWW demonstration passed',
  'Résultat inattendu': 'Unexpected result',
  Écriture: 'Write',
  'Valeur lue': 'Value read',
  'Timestamp Cassandra (µs)': 'Cassandra timestamp (µs)',
  Initiale: 'Initial',
  'Rejeu ancien (18)': 'Older replay (18)',
  'Écriture plus récente (35)': 'Newer write (35)',
  'Les timestamps explicites USING TIMESTAMP départagent les écritures sur la même clé.':
    'Explicit USING TIMESTAMP values resolve writes to the same key.',
  Couverture: 'Coverage',
  'Pluie sur 7j': '7-day rainfall',
  Oui: 'Yes',
  Non: 'No',
  'Requêtes de soutenance': 'Presentation queries',
  'Q1–Q8 : résultats réels des deux bases, sans données de secours.':
    'Q1–Q8: real database results, no fallback data.',
  'Q1 · Mesures du jour': 'Q1 · Daily measurements',
  'Q2 · Dernières mesures': 'Q2 · Latest measurements',
  'Q3 · Cumul mensuel': 'Q3 · Monthly totals',
  'Q4 · Alertes ouvertes': 'Q4 · Open alerts',
  'Q5 · Stations silencieuses': 'Q5 · Offline stations',
  'Moyennes 7 jours': '7-day averages',
  'Alertes par département': 'Alerts by department',
  'Analyser la sécheresse': 'Analyze drought',
  'Laboratoire de distribution': 'Distributed database lab',
  'Hachage cohérent, RF=3, LOCAL_QUORUM et LWW': 'Consistent hashing, RF=3, LOCAL_QUORUM and LWW',
  'Lire les nœuds Cassandra': 'Read Cassandra nodes',
  'Exécuter USING TIMESTAMP': 'Run USING TIMESTAMP',
  'La redistribution physique se vérifie avec le script p05-cluster-demo.sh, pas avec un dessin simulé.':
    'Verify physical redistribution with p05-cluster-demo.sh, not a simulated diagram.',
  'Résultat · ': 'Result · ',
  'Requête exécutée par le serveur.': 'Query executed by the server.',
  'Tableau de bord': 'Dashboard',
  Historique: 'History',
  Carte: 'Map',
  'Labo P05': 'P05 Lab',
  Comptes: 'Accounts',
  'Connexion au réseau…': 'Connecting to network…',
  Référencée: 'Verified',
  Modifier: 'Edit',
  Jeton: 'Token',
  'Remplacer le jeton de cette station ?': 'Replace this station token?',
  'RÉSEAU MÉTÉOROLOGIQUE': 'WEATHER NETWORK',
  'Météo Adamaoua': 'Adamawa Weather',
  'Suivi des stations et de leurs dernières observations.':
    'Monitor stations and their latest observations.',
  'Stations actives': 'Active stations',
  'Stations en panne': 'Offline stations',
  'Dernière observation · ': 'Latest observation · ',
  'Cumuls et moyennes': 'Totals and averages',
  'Sélectionnez une station et un mois pour analyser les observations Cassandra.':
    'Select a station and month to analyze Cassandra observations.',
  Analyser: 'Analyze',
  'Réseau de stations': 'Station network',
  'Voir toutes': 'View all',
  'Emplacement de test': 'Test location',
  'Créez une station pour commencer.': 'Create a station to get started.',
  'Alertes récentes': 'Recent alerts',
  'Aucune alerte active dans les résultats.': 'No active alerts in the results.',
  'Stations météorologiques': 'Weather stations',
  'Coordonnées GeoJSON : longitude puis latitude.': 'GeoJSON coordinates: longitude then latitude.',
  'Ajouter une station': 'Add a station',
  Coordonnées: 'Coordinates',
  'Dernier contact': 'Last contact',
  'Fiche · ': 'Profile · ',
  Fermer: 'Close',
  'Fréquence : ': 'Frequency: ',
  ' minutes · coordonnées ': ' minutes · coordinates ',
  référencées: 'verified',
  Capteur: 'Sensor',
  Unité: 'Unit',
  'Maintenance ajoutée.': 'Maintenance added.',
  'Ajouter une maintenance': 'Add maintenance',
  'Jeton de station — à conserver maintenant': 'Station token — save it now',
  Masquer: 'Hide',
  'Modifier ': 'Edit ',
  'Nouvelle station': 'New station',
  'Station enregistrée.': 'Station saved.',
  Identifiant: 'ID',
  Nom: 'Name',
  Localité: 'Locality',
  'Capteur de pression': 'Pressure sensor',
  Girouette: 'Wind vane',
  'Installation · heure Cameroun': 'Installation · Cameroon time',
  'Qualité des coordonnées': 'Coordinate quality',
  'Test / démonstration': 'Test / demonstration',
  Référencées: 'Verified',
  'Référence géographique (si vérifiée)': 'Geographic reference (if verified)',
  Enregistrer: 'Save',
  Annuler: 'Cancel',
  'Saisie et simulation': 'Entry and simulation',
  'Les données de test ne sont pas des observations météorologiques réelles.':
    'Test data is not real weather observations.',
  'Mesure déjà enregistrée.': 'Measurement already saved.',
  'Mesure enregistrée et règles d’alerte évaluées.': 'Measurement saved and alert rules evaluated.',
  'Station active': 'Active station',
  'Horodatage · Cameroun': 'Timestamp · Cameroon',
  'Envoyer la mesure': 'Submit measurement',
  'Générer une mesure de test': 'Generate test measurement',
  'Mesure simulée enregistrée : ': 'Simulated measurement saved: ',
  'Historique et statistiques': 'History and statistics',
  'Filtres UTC côté serveur · affichage en heure du Cameroun.':
    'Server-side UTC filters · displayed in Cameroon time.',
  Toutes: 'All',
  Du: 'From',
  Au: 'To',
  'Paramètre du graphique': 'Chart parameter',
  'Appliquer les filtres': 'Apply filters',
  'Tendance · ': 'Trend · ',
  'Courbe des mesures de la page affichée (50 maximum).':
    'Chart of displayed measurements (maximum 50).',
  'Statistiques des mesures Cassandra': 'Cassandra measurement statistics',
  'Période filtrée · groupes distincts par station et origine.':
    'Filtered period · separate groups by station and source.',
  Nombre: 'Count',
  'Moyenne ': 'Average ',
  Précédent: 'Previous',
  Suivant: 'Next',
  'Carte du réseau': 'Network map',
  'Les emplacements de test ne représentent pas des stations physiques confirmées.':
    'Test locations are not confirmed physical stations.',
  'Vert : active · Gris : inactive. Cliquez sur une station pour ses informations.':
    'Green: active · Gray: inactive. Click a station for details.',
  'Recherche de proximité': 'Nearby search',
  'Requête MongoDB sur l’index géospatial 2dsphere.':
    'MongoDB query using the 2dsphere geospatial index.',
  'Rayon (km)': 'Radius (km)',
  Rechercher: 'Search',
  'Toutes les stations': 'All stations',
  'Seuils de démonstration, non officiels.': 'Unofficial demonstration thresholds.',
  'Détecter les stations silencieuses': 'Detect silent stations',
  Événement: 'Event',
  'Valeur / seuil': 'Value / threshold',
  Clôturée: 'Resolved',
  Clôturer: 'Resolve',
  'Seuils configurables': 'Configurable thresholds',
  'À faire valider par l’encadreur.': 'Subject to supervisor approval.',
  'Seuils enregistrés.': 'Thresholds saved.',
  'Silence (60 minutes)': 'Silence (60 minutes)',
  'Sécheresse (mm sur 7 jours)': 'Drought (mm over 7 days)',
  'Enregistrer les seuils': 'Save thresholds',
  'Comptes et autorisations': 'Accounts and permissions',
  'E-mail': 'Email',
  Rôle: 'Role',
  'Votre compte': 'Your account',
  Désactiver: 'Disable',
  Activer: 'Enable',
  Administrateur: 'Administrator',
  Observateur: 'Observer',
  'Modifier ce rôle ?': 'Change this role?',
  'Créer un compte': 'Create account',
  'Compte créé.': 'Account created.',
  'Mot de passe (12 caractères minimum)': 'Password (minimum 12 characters)',
  Créer: 'Create',
  Déconnexion: 'Sign out',
  Actualiser: 'Refresh',
  Sortir: 'Sign out',
  'Prototype académique · les simulations et coordonnées de test sont signalées.':
    'Academic prototype · simulations and test coordinates are identified.',
  'Chargement…': 'Loading…',
  'P05 · Cassandra + MongoDB · Adamaoua · Heure locale UTC+1 · ':
    'P05 · Cassandra + MongoDB · Adamawa · Local time UTC+1 · ',
  Livrables: 'Deliverables',
  'Navigation mobile': 'Mobile navigation',
  Accueil: 'Home',
  'Mot de passe actuel incorrect.': 'Incorrect current password.',
  'Identifiants invalides.': 'Invalid credentials.',
  'Connectez-vous.': 'Please sign in.',
  'Session expirée.': 'Session expired.',
  'Cassandra non configurée ou indisponible.': 'Cassandra is not configured or unavailable.',
  'Service temporairement indisponible. Vérifiez MongoDB et Cassandra.':
    'Service temporarily unavailable. Check MongoDB and Cassandra.',
};
let language = 'fr';
try {
  if (localStorage.getItem('p05-lang') === 'en') language = 'en';
} catch {}
document.documentElement.lang = language;
const materialPaths = {
  dashboard: 'M3 3h7v9H3V3zm11 0h7v5h-7V3zM3 16h7v5H3v-5zm11-4h7v9h-7v-9z',
  sensors:
    'M7.76 16.24a6 6 0 0 1 0-8.48L6.34 6.34a8 8 0 0 0 0 11.32l1.42-1.42zm8.48 0 1.42 1.42a8 8 0 0 0 0-11.32l-1.42 1.42a6 6 0 0 1 0 8.48zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4.93 19.07a10 10 0 0 1 0-14.14L3.51 3.51a12 12 0 0 0 0 16.98l1.42-1.42zm14.14 0 1.42 1.42a12 12 0 0 0 0-16.98l-1.42 1.42a10 10 0 0 1 0 14.14z',
  history:
    'M13 3a9 9 0 0 0-8.95 8H1l4 4 4-4H6.07A7 7 0 1 1 13 19a6.97 6.97 0 0 1-4.9-2l-1.4 1.4A9 9 0 1 0 13 3zm-1 5h2v5l4 2-1 1.7-5-2.7z',
  map: 'm20.5 3-5.5 2-6-2-6 2.02V21l6-2 6 2 6-2V3.5zM10 5.45l4 1.33v11.77l-4-1.33zM5 6.46l3-1v11.1l-3 1zm11 .32 3-1.09v11.85l-3 1z',
  notifications:
    'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1z',
  science:
    'M9 3h6v2h-1v5.5l5.7 8.1A1.5 1.5 0 0 1 18.5 21h-13a1.5 1.5 0 0 1-1.2-2.4l5.7-8.1V5H9zm3 8-3.5 5h7z',
  group:
    'M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 2c-2.33 0-7 1.17-7 3.5V20h14v-3.5C15 14.17 10.33 13 8 13zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V20h6v-3.5c0-2.33-4.67-3.5-7-3.5z',
  sunny:
    'M6.76 4.84 4.96 3.05 3.55 4.46l1.79 1.79zM1 11h3v2H1zm10-10h2v3h-2zm8.04 2.05-1.8 1.79 1.42 1.41 1.79-1.79zM20 11h3v2h-3zM12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm-1 14h2v3h-2zm6.24-.84 1.8 1.79 1.41-1.41-1.79-1.79zM3.55 19.54l1.41 1.41 1.8-1.79-1.42-1.41z',
  location_on:
    'M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z',
  warning: 'M1 21h22L12 2zm12-3h-2v-2h2zm0-4h-2v-4h2z',
  dark_mode: 'M12 2a10 10 0 1 0 10 10c0-.5-.04-1-.11-1.47A8 8 0 0 1 13.47 2.1 10 10 0 0 0 12 2z',
  close:
    'm18.3 5.71-1.41-1.41L12 9.17 7.11 4.3 5.7 5.71 10.59 12 5.7 16.89l1.41 1.41L12 13.41l4.89 4.89 1.41-1.41L13.41 12z',
  refresh: 'M17.65 6.35A8 8 0 1 0 20 12h-2a6 6 0 1 1-1.76-4.24L13 11h8V3z',
};
function Icon({ name, size = 24 }) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'currentColor',
      'aria-hidden': true,
      focusable: false,
      style: { display: 'inline-block', flexShrink: 0 },
    },
    h('path', { d: materialPaths[name] || materialPaths.dashboard }),
  );
}
const tr = (s) => (language === 'en' ? translations[s] || s : s);
const bi = (fr, en) => (language === 'en' ? en : fr);
function LanguageSwitch() {
  return h(
    'div',
    { className: 'actions', role: 'group', 'aria-label': 'Language / Langue' },
    ...['fr', 'en'].map((l) =>
      h(
        'button',
        {
          key: l,
          type: 'button',
          className: 'button ' + (language === l ? '' : 'secondary'),
          'aria-pressed': language === l,
          onClick: () => {
            if (l === language) return;
            try {
              localStorage.setItem('p05-lang', l);
            } catch {}
            location.reload();
          },
        },
        l.toUpperCase(),
      ),
    ),
  );
}

const labels = {
  temperatureC: tr('Température'),
  humidityPct: tr('Humidité'),
  precipitationMm: tr('Précipitations'),
  windSpeedKmh: tr('Vitesse du vent'),
  windDirectionDeg: tr('Direction du vent'),
  pressureHpa: tr('Pression'),
};
const units = {
  temperatureC: '°C',
  humidityPct: '%',
  precipitationMm: 'mm',
  windSpeedKmh: 'km/h',
  windDirectionDeg: '°',
  pressureHpa: 'hPa',
};
const sourceLabels = {
  simulated: tr('Simulation'),
  manual: tr('Saisie manuelle'),
  sensor: tr('Capteur déclaré'),
  system: tr('Système'),
};
const alertLabels = {
  high_temperature: tr('Température élevée'),
  heavy_rainfall: tr('Fortes précipitations'),
  strong_wind: tr('Vent fort'),
  silent_station: tr('Station silencieuse'),
  drought: tr('Sécheresse'),
};
const fmt = (n) =>
  n == null || !Number.isFinite(Number(n))
    ? '—'
    : Number(n).toLocaleString(language === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 1 });
const local = (d) =>
  d
    ? new Date(d).toLocaleString(language === 'en' ? 'en-GB' : 'fr-FR', {
        timeZone: 'Africa/Douala',
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : '—';
const asInput = (d) => new Date(d.getTime() + 3600000).toISOString().slice(0, 16);
const utc = (s) => new Date(s + ':00+01:00').toISOString();
let token = '';
try {
  token = sessionStorage.getItem('p05-token') || '';
} catch {}
function setToken(v) {
  token = v;
  try {
    if (v) sessionStorage.setItem('p05-token', v);
    else sessionStorage.removeItem('p05-token');
  } catch {}
}
async function api(url, body, method = body ? 'POST' : 'GET') {
  const options = {
    method,
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  };
  const [route, ...query] = url.split('?');
  const params = new URLSearchParams(query.join('?'));
  params.set('__p05route', route);
  const direct = '/api/handler?' + params.toString();
  const isVercel = location.hostname.endsWith('.vercel.app');
  let r = await fetch(isVercel ? direct : '/api/' + url, {
    ...options,
    signal: AbortSignal.timeout(20000),
  });
  if (
    !isVercel &&
    r.status === 404 &&
    !(r.headers.get('content-type') || '').includes('application/json')
  )
    r = await fetch(direct, { ...options, signal: AbortSignal.timeout(20000) });
  let data;
  try {
    data = await r.json();
  } catch {
    const e = Error(
      bi(
        'Erreur de communication avec le serveur (HTTP ' + r.status + ').',
        'Server communication error (HTTP ' + r.status + ').',
      ),
    );
    e.status = r.status;
    throw e;
  }
  if (!r.ok) {
    const e = Error(tr(data.error || 'Service indisponible.'));
    e.status = r.status;
    throw e;
  }
  return data;
}
function button(label, onClick, opts = {}) {
  return h(
    'button',
    {
      type: 'button',
      className: opts.secondary ? 'button secondary' : 'button',
      onClick,
      disabled: opts.disabled,
    },
    label,
  );
}
function field(label, name, type = 'text', value = '', extra = {}) {
  return h(
    'label',
    { className: 'field', key: name },
    h('span', null, label),
    h('input', { name, type, defaultValue: value, required: true, ...extra }),
  );
}
function select(label, name, options, value, props = {}) {
  return h(
    'label',
    { className: 'field', key: name },
    h('span', null, label),
    h(
      'select',
      { name, ...(props.onChange ? { value } : { defaultValue: value }), ...props },
      options.map(([v, l]) => h('option', { key: v, value: v }, l)),
    ),
  );
}
function Panel({ title, subtitle, action, children }) {
  return h(
    'section',
    { className: 'panel' },
    h(
      'div',
      { className: 'panel-head' },
      h('div', null, h('h2', null, title), subtitle && h('p', { className: 'muted' }, subtitle)),
      action,
    ),
    children,
  );
}
function Source({ value }) {
  return h(
    'span',
    { className: 'tag ' + (value === 'simulated' ? 'test' : '') },
    sourceLabels[value] || tr('Inconnue'),
  );
}
function Status({ active }) {
  return h('span', { className: 'tag ' + (active ? 'ok' : '') }, active ? tr('Active') : tr('Inactive'));
}
function Table({ heads, rows }) {
  return h(
    'div',
    { className: 'table-wrap' },
    h(
      'table',
      null,
      h(
        'thead',
        null,
        h(
          'tr',
          null,
          heads.map((x, i) => h('th', { key: i }, x)),
        ),
      ),
      h(
        'tbody',
        null,
        rows.map((row, i) =>
          h(
            'tr',
            { key: i },
            row.map((cell, j) => h('td', { key: j }, cell)),
          ),
        ),
      ),
    ),
    !rows.length && h('p', { className: 'empty' }, tr('Aucune donnée disponible.')),
  );
}
function Trend({ rows, parameter }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current || !rows.length) return;
    const groups = new Map();
    for (const m of [...rows].reverse()) {
      const key = m.metadata.stationId + ' · ' + (sourceLabels[m.source] || m.source);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ x: Date.parse(m.dateMeasured), y: m[parameter] });
    }
    const palette = ['#2867d6', '#139c8a', '#c07b19', '#8758c7', '#e06b6b'];
    const chart = new Chart(ref.current, {
      type: 'line',
      data: {
        datasets: [...groups].map(([label, data], i) => ({
          label,
          data,
          borderColor: palette[i % palette.length],
          backgroundColor: palette[i % palette.length],
          pointRadius: 2,
          tension: 0.2,
          spanGaps: false,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            type: 'linear',
            ticks: {
              callback: (v) =>
                new Date(v).toLocaleString(language === 'en' ? 'en-GB' : 'fr-FR', {
                  timeZone: 'Africa/Douala',
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                }),
            },
          },
          y: { title: { display: true, text: units[parameter] } },
        },
        plugins: { tooltip: { callbacks: { title: (items) => local(items[0]?.parsed.x) } } },
      },
    });
    return () => chart.destroy();
  }, [rows, parameter]);
  return rows.length
    ? h(
        'div',
        { className: 'chart' },
        h('canvas', { ref, role: 'img', 'aria-label': tr('Courbe de ') + labels[parameter] }),
      )
    : h('p', { className: 'empty' }, tr('Pas de mesure pour cette période.'));
}
function MapView({ stations, live }) {
  const el = useRef(null);
  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current).setView([7.05, 13.15], 8);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    const points = [];
    const weather = new Map((live?.items || []).map((x) => [x.stationId, x]));
    for (const s of stations) {
      const [lon, lat] = s.coordinates.coordinates;
      points.push([lat, lon]);
      const popup = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = s.name;
      popup.append(
        title,
        document.createElement('br'),
        document.createTextNode(
          (s.status === 'active' ? tr('Active') : tr('Inactive')) +
            ' · ' +
            (s.locationQuality === 'test' ? tr('Coordonnées de test') : tr('Coordonnées référencées')),
        ),
        document.createElement('br'),
        document.createTextNode(
          s.latest
            ? fmt(s.latest.temperatureC) + ' °C · ' + sourceLabels[s.latest.source]
            : tr('Aucune mesure'),
        ),
      );
      const w = weather.get(s._id);
      if (w) {
        popup.append(
          document.createElement('br'),
          document.createTextNode(
            bi('Météo API : ', 'API weather: ') +
              fmt(w.temperatureC) +
              ' °C · ' +
              w.provider +
              ' · ' +
              local(w.dateMeasured),
          ),
        );
      }
      L.circleMarker([lat, lon], {
        radius: 9,
        color: '#fff',
        weight: 2,
        fillColor: w ? '#2364d2' : s.status === 'active' ? '#169b76' : '#8797ad',
        fillOpacity: 1,
      })
        .addTo(map)
        .bindPopup(popup);
    }
    if (points.length) map.fitBounds(points, { padding: [30, 30], maxZoom: 10 });
    return () => map.remove();
  }, [stations, live]);
  return h('div', { ref: el, className: 'map', 'aria-label': tr('Carte des stations de l’Adamaoua') });
}
function Login({ onLogin }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [health, setHealth] = useState('checking');
  useEffect(() => {
    let alive = true;
    fetch('/api/health', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (alive)
          setHealth(
            d.mongo === 'connected'
              ? d.cassandra === 'connected'
                ? 'connected'
                : d.measurementMode === 'mongodb'
                  ? 'mongoDemo'
                  : 'partial'
              : 'unavailable',
          );
      })
      .catch(() => {
        if (alive) setHealth('unavailable');
      });
    return () => {
      alive = false;
    };
  }, []);
  return h(
    'main',
    { className: 'login' },
    h(
      'div',
      { className: 'login-art' },
      h('div', { className: 'brand-mark' }, h(Icon, { name: 'sunny', size: 30 })),
      h('p', { className: 'eyebrow' }, 'P05 · ADAMAOUA'),
      h('h1', null, tr('Le réseau météo, à portée de main.')),
      h('p', null, tr('Supervision des stations, observations et alertes dans une interface unique.')),
    ),
    h(
      'form',
      {
        className: 'login-form',
        onSubmit: async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          const b = Object.fromEntries(new FormData(e.currentTarget));
          try {
            const result = await api('auth/login', b);
            setToken(result.token);
            onLogin(result.user);
          } catch (err) {
            setError(err.message);
          } finally {
            setBusy(false);
          }
        },
      },
      h(LanguageSwitch),
      h('p', { className: 'eyebrow' }, tr('ESPACE SÉCURISÉ')),
      h('h2', null, tr('Connexion')),
      h(
        'p',
        { className: 'muted' },
        bi(
          'Compte de démonstration prérempli (lecture seule). Cliquez sur Se connecter, ou saisissez vos identifiants administrateur.',
          'Demo account prefilled (read-only). Click Sign in, or enter your administrator credentials.',
        ),
      ),
      h(
        'p',
        { className: health === 'unavailable' ? 'error' : 'muted', role: 'status' },
        health === 'checking'
          ? tr('Vérification du serveur…')
          : health === 'connected'
            ? tr('MongoDB et Cassandra connectés.')
            : health === 'mongoDemo'
              ? bi('MongoDB connecté · mode démonstration.', 'MongoDB connected · demonstration mode.')
              : health === 'partial'
                ? bi(
                    'MongoDB connecté · Cassandra indisponible. Connexion et stations accessibles.',
                    'MongoDB connected · Cassandra unavailable. Sign-in and stations available.',
                  )
                : tr('MongoDB ou Cassandra indisponible : vérifiez les connexions du serveur.'),
      ),
      field(tr('Adresse e-mail'), 'email', 'email', 'demo@weatherlab.test', {
        autoComplete: 'username',
      }),
      field(tr('Mot de passe'), 'password', 'password', 'WeatherLabDemo2026!', {
        autoComplete: 'current-password',
      }),
      error && h('p', { role: 'alert', className: 'error' }, error),
      h('button', { className: 'button', disabled: busy }, busy ? tr('Connexion…') : tr('Se connecter')),
      h(
        'p',
        null,
        h(
          'a',
          { href: '/livrables.html', className: 'text-link' },
          tr('Rapport PDF et présentation PowerPoint'),
        ),
      ),
      h(
        'p',
        null,
        h(
          'a',
          {
            href: '/explorer.html',
            target: '_blank',
            rel: 'noopener noreferrer',
            className: 'text-link',
          },
          bi('Preuves Cassandra : laboratoire distribué', 'Cassandra evidence: distributed lab'),
        ),
      ),
      h('p', { className: 'muted' }, tr('Prototype académique · Cassandra + MongoDB · P05')),
    ),
  );
}
function DashboardStats({ stations }) {
  const [id, setId] = useState('STA001'),
    [month, setMonth] = useState(new Date().toISOString().slice(0, 7)),
    [data, setData] = useState([]),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!stations.length) return;
    let active = true;
    setData([]);
    setError('');
    setLoading(true);
    api('p05/q3?' + new URLSearchParams({ stationId: id, month, source: 'simulated' }))
      .then((r) => {
        if (active) setData(r.items);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, month, stations.length]);
  return h(
    React.Fragment,
    null,
    h(
      'div',
      { className: 'form-grid' },
      select(
        'Station',
        'dashboardStation',
        stations.length ? stations.map((s) => [s._id, s.name]) : [['STA001', 'STA001']],
        id,
        { onChange: (e) => setId(e.target.value) },
      ),
      h(
        'label',
        { className: 'field' },
        tr('Mois UTC'),
        h('input', { type: 'month', value: month, onChange: (e) => setMonth(e.target.value) }),
      ),
    ),
    loading
      ? h('p', { className: 'muted' }, tr('Calcul…'))
      : error
        ? h('p', { className: 'error' }, error)
        : h(Table, {
            heads: [
              tr('Origine'),
              tr('Mesures'),
              tr('Cumul pluie mm'),
              tr('Température moyenne °C'),
              tr('Humidité moyenne %'),
            ],
            rows: data.map((s) => [
              s._id.source,
              s.count,
              fmt(s.rainfallMm),
              fmt(s.temperatureC),
              fmt(s.humidityPct),
            ]),
          }),
  );
}
function DistributedLab({ stations, admin, run, busy }) {
  const [stationId, setStationId] = useState('STA001'),
    [department, setDepartment] = useState('Vina'),
    [day, setDay] = useState(new Date().toISOString().slice(0, 10)),
    [month, setMonth] = useState(new Date().toISOString().slice(0, 7)),
    [result, setResult] = useState(null),
    [kind, setKind] = useState('');
  const departments = ['Vina', 'Mbéré', 'Djérem', 'Mayo-Banyo', 'Faro-et-Déo'];
  const request = (type, path, body) =>
    run(async () => {
      const data = await api(path, body);
      setKind(type);
      setResult(data);
    });
  const qs = (data) => new URLSearchParams(data).toString();
  const source = 'simulated';
  let output = null;
  if (result) {
    if (kind === 'Q8')
      output = h(Table, {
        heads: [tr('Date'), tr('Type'), tr('Note'), tr('Origine')],
        rows: result.items.map((a) => [local(a.date), a.type, a.note, a.source]),
      });
    if (kind === 'Q1')
      output = h(Table, {
        heads: [
          tr('Horodatage UTC'),
          tr('Température °C'),
          tr('Humidité %'),
          tr('Pluie mm'),
          tr('Vent km/h'),
        ],
        rows: result.items.map((m) => [
          new Date(m.dateMeasured).toISOString(),
          fmt(m.temperatureC),
          fmt(m.humidityPct),
          fmt(m.precipitationMm),
          fmt(m.windSpeedKmh),
        ]),
      });
    if (kind === 'Q2')
      output = h(Table, {
        heads: [
          'Station',
          tr('Département'),
          tr('Dernière mesure'),
          tr('Température °C'),
          tr('Origine'),
        ],
        rows: result.items.map((s) => [
          s.name,
          s.department,
          local(s.latest?.dateMeasured),
          fmt(s.latest?.temperatureC),
          s.latest?.source || '—',
        ]),
      });
    if (kind === 'Q3')
      output = h(Table, {
        heads: [
          tr('Origine'),
          tr('Mesures'),
          tr('Cumul mm'),
          tr('Moyenne °C'),
          tr('Humidité moyenne %'),
        ],
        rows: result.items.map((s) => [
          s._id.source,
          s.count,
          fmt(s.rainfallMm),
          fmt(s.temperatureC),
          fmt(s.humidityPct),
        ]),
      });
    if (kind === 'Q4')
      output = h(Table, {
        heads: ['Station', tr('Département'), 'Type', tr('Origine'), tr('Valeur'), 'Date'],
        rows: result.items.map((a) => [
          a.stationId,
          a.department || '—',
          a.type,
          a.source,
          fmt(a.observedValue) + ' ' + a.unit,
          local(a.createdAt),
        ]),
      });
    if (kind === 'Q5')
      output = h(Table, {
        heads: ['Station', tr('Département'), tr('Dernière mesure'), tr('Silence (min)')],
        rows: result.items.map((s) => [
          s.stationId,
          s.department,
          local(s.lastMeasurement),
          s.minutesSinceLast ?? tr('Jamais'),
        ]),
      });
    if (kind === 'rolling')
      output = h(Table, {
        heads: [
          tr('Origine'),
          tr('Jour UTC'),
          tr('Nombre de mesures'),
          tr('Moyenne glissante 7j °C'),
          tr('Pluie 7j mm'),
        ],
        rows: result.items.flatMap((s) =>
          s.days.map((d) => [s.source, d.day, d.count, fmt(d.averageTemperature), fmt(d.rainfallMm)]),
        ),
      });
    if (kind === 'departments')
      output = h(Table, {
        heads: [tr('Département'), tr('Statut'), tr('Origine'), tr('Alertes')],
        rows: result.items.map((a) => [a._id.department, a._id.status, a._id.source, a.count]),
      });
    if (kind === 'topology' && result.backend === 'mongodb')
      output = h(
        'p',
        { className: 'muted' },
        bi(
          'MongoDB actif. Cassandra hors ligne : aucune topologie Cassandra mesurée.',
          'MongoDB active. Cassandra offline: no measured Cassandra topology.',
        ),
      );
    else if (kind === 'topology')
      output = h(
        React.Fragment,
        null,
        h('p', null, 'Keyspace : ' + result.keyspace + ' · ' + result.consistency),
        h('p', { className: 'muted' }, tr('Réplication : ') + JSON.stringify(result.replication)),
        h(Table, {
          heads: [tr('Nœud'), 'Datacenter', 'Rack', tr('État'), tr('Jetons')],
          rows: result.hosts.map((a) => [
            a.address,
            a.datacenter,
            a.rack,
            a.up ? 'UP' : 'DOWN',
            a.tokenCount ?? '—',
          ]),
        }),
        h(
          'p',
          { className: 'muted' },
          tr(
            'RF=3 : R=2, W=2, R+W=4 > N=3. Ajouter un quatrième nœud ne change pas RF. Comparez les sorties réelles nodetool ring et status.',
          ),
        ),
      );
    if (kind === 'lww')
      output = h(
        React.Fragment,
        null,
        h(
          'p',
          { className: result.passed ? 'success' : 'error' },
          result.passed ? tr('Démonstration LWW réussie') : tr('Résultat inattendu'),
        ),
        h(Table, {
          heads: [
            tr('Écriture'),
            tr('Valeur lue'),
            result.backend === 'mongodb'
              ? bi('Horodatage MongoDB (µs)', 'MongoDB timestamp (µs)')
              : tr('Timestamp Cassandra (µs)'),
          ],
          rows: [
            [tr('Initiale'), result.first.value, result.first.writeTimestamp],
            [tr('Rejeu ancien (18)'), result.replay.value, result.replay.writeTimestamp],
            [tr('Écriture plus récente (35)'), result.newer.value, result.newer.writeTimestamp],
            ...(result.concurrent
              ? [
                  [
                    bi('Concurrence (29 et 33)', 'Concurrent writes (29 and 33)'),
                    result.concurrent.value,
                    result.concurrent.writeTimestamp,
                  ],
                ]
              : []),
          ],
        }),
        h(
          'p',
          { className: 'muted' },
          result.backend === 'mongodb'
            ? bi(
                'Expérience MongoDB : mise à jour conditionnelle selon l’horodatage, pas une exécution Cassandra.',
                'MongoDB experiment: conditional timestamp update, not Cassandra execution.',
              )
            : tr('Les timestamps explicites USING TIMESTAMP départagent les écritures sur la même clé.'),
        ),
      );
    if (kind === 'drought')
      output = h(Table, {
        heads: [tr('Origine'), tr('Couverture'), tr('Pluie sur 7j'), tr('Sécheresse')],
        rows: result.items.map((a) => [
          a.source,
          fmt(a.coverage * 100) + ' %',
          fmt(a.rainfallMm) + ' mm',
          a.dry ? tr('Oui') : tr('Non'),
        ]),
      });
  }
  return h(
    React.Fragment,
    null,
    h(
      Panel,
      {
        title: tr('Requêtes de soutenance'),
        subtitle: bi(
          'Q1–Q8 : requêtes sur les données enregistrées dans la base active.',
          'Q1–Q8: queries over records in the active database.',
        ),
      },
      h(
        'div',
        { className: 'form-grid' },
        select(
          'Station',
          'labStation',
          stations.length ? stations.map((s) => [s._id, s.name]) : [['STA001', 'STA001']],
          stationId,
          { onChange: (e) => setStationId(e.target.value) },
        ),
        select(
          tr('Département'),
          'labDepartment',
          departments.map((d) => [d, d]),
          department,
          { onChange: (e) => setDepartment(e.target.value) },
        ),
        h(
          'label',
          { className: 'field' },
          tr('Jour UTC'),
          h('input', { type: 'date', value: day, onChange: (e) => setDay(e.target.value) }),
        ),
        h(
          'label',
          { className: 'field' },
          tr('Mois UTC'),
          h('input', { type: 'month', value: month, onChange: (e) => setMonth(e.target.value) }),
        ),
      ),
      h(
        'div',
        { className: 'lab-actions' },
        button(
          tr('Q1 · Mesures du jour'),
          () => request('Q1', 'p05/q1?' + qs({ stationId, day, source })),
          { disabled: busy },
        ),
        button(tr('Q2 · Dernières mesures'), () => request('Q2', 'p05/q2?' + qs({ department })), {
          disabled: busy,
        }),
        button(
          tr('Q3 · Cumul mensuel'),
          () => request('Q3', 'p05/q3?' + qs({ stationId, month, source })),
          { disabled: busy },
        ),
        button(tr('Q4 · Alertes ouvertes'), () => request('Q4', 'p05/q4'), { disabled: busy }),
        button(tr('Q5 · Stations silencieuses'), () => request('Q5', 'p05/q5'), { disabled: busy }),
        button(
          'Q6 · ' + tr('Moyennes 7 jours'),
          () => request('rolling', 'p05/rolling?' + qs({ stationId, month, source })),
          { secondary: true, disabled: busy },
        ),
        button(
          'Q7 · ' + tr('Alertes par département'),
          () => request('departments', 'p05/alerts-by-department'),
          { secondary: true, disabled: busy },
        ),
        button('Q8 · Maintenance', () => request('Q8', 'p05/q8?' + qs({ stationId })), {
          secondary: true,
          disabled: busy,
        }),
        admin &&
          button(tr('Analyser la sécheresse'), () => request('drought', 'p05/drought', { stationId }), {
            secondary: true,
            disabled: busy,
          }),
      ),
    ),
    h(
      Panel,
      {
        title: tr('Laboratoire de distribution'),
        subtitle: tr('Hachage cohérent, RF=3, LOCAL_QUORUM et LWW'),
      },
      h(
        'div',
        { className: 'lab-actions' },
        button(tr('Lire les nœuds Cassandra'), () => request('topology', 'p05/topology'), {
          secondary: true,
          disabled: busy,
        }),
        admin &&
          button(
            bi('Tester la résolution LWW', 'Test LWW resolution'),
            () => request('lww', 'p05/lww', {}),
            { disabled: busy },
          ),
      ),
      h(
        'p',
        { className: 'muted' },
        tr(
          'La redistribution physique se vérifie avec le script p05-cluster-demo.sh, pas avec un dessin simulé.',
        ),
      ),
    ),
    h(
      Panel,
      {
        title: bi('Essais Cassandra du 17 décembre', 'Cassandra tests on 17 December'),
        subtitle: bi(
          'Résultats enregistrés dans le laboratoire local. Le diagnostic indique la base active sur ce serveur.',
          'Recorded local results. Health shows the current server database.',
        ),
      },
      h(
        'div',
        { className: 'actions' },
        h(
          'a',
          { className: 'button', href: '/explorer.html', target: '_blank', rel: 'noopener' },
          bi('Explorer les mesures', 'Explore measurements'),
        ),
        h(
          'a',
          { className: 'text-link', href: '/livrables.html' },
          bi('Rapport et présentation', 'Report and presentation'),
        ),
        h(
          'a',
          { className: 'text-link', href: '/api/health', target: '_blank', rel: 'noopener' },
          bi('Diagnostic actuel', 'Current health'),
        ),
      ),
    ),
    result &&
      h(
        Panel,
        { title: tr('Résultat · ') + kind, subtitle: tr('Requête exécutée par le serveur.') },
        output,
      ),
  );
}
function weatherLabel(code, symbol) {
  if (symbol) return symbol.replaceAll('_', ' ');
  if (code == null) return bi('Conditions inconnues', 'Unknown conditions');
  if (code === 0) return bi('Ciel dégagé', 'Clear sky');
  if (code <= 3) return bi('Partiellement nuageux', 'Partly cloudy');
  if (code <= 48) return bi('Brouillard', 'Fog');
  if (code <= 67) return bi('Pluie', 'Rain');
  if (code <= 77) return bi('Neige', 'Snow');
  if (code <= 82) return bi('Averses', 'Showers');
  if (code >= 95) return bi('Orage', 'Thunderstorm');
  return bi('Précipitations', 'Precipitation');
}
function WeatherLive({ stations, live, onRefresh }) {
  const [id, setId] = useState('STA001'),
    [data, setData] = useState(null),
    [archive, setArchive] = useState(null),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    setData(null);
    setArchive(null);
    setErr('');
    api('weather/station/' + encodeURIComponent(id))
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) setErr(e.message);
      });
    return () => {
      active = false;
    };
  }, [id]);
  const st = stations.find((s) => s._id === id);
  const w = data?.weather;
  const recent = w || live?.items?.find((x) => x.stationId === id);
  return h(
    React.Fragment,
    null,
    h(
      Panel,
      {
        title: bi('Météo actuelle · Adamaoua', 'Current weather · Adamawa'),
        subtitle: bi(
          'Estimations de modèles météorologiques, non mesures de capteurs physiques.',
          'Weather model estimates, not physical sensor readings.',
        ),
        action: button(bi('Actualiser le réseau', 'Refresh network'), onRefresh, { secondary: true }),
      },
      h(
        'div',
        { className: 'form-grid' },
        select(
          'Station',
          'liveStation',
          stations.length ? stations.map((s) => [s._id, s.name]) : [['STA001', 'Ngaoundéré']],
          id,
          { onChange: (e) => setId(e.target.value) },
        ),
      ),
      h(
        'p',
        { className: 'muted' },
        bi('Points météo disponibles : ', 'Weather points available: ') +
          (live?.available ?? 0) +
          ' / ' +
          (live?.total ?? stations.length) +
          ' · ' +
          bi('Actualisés : ', 'Fresh: ') +
          (live?.fresh ?? 0),
      ),
      recent
        ? h(
            'div',
            { className: 'live-weather-hero' },
            h(
              'div',
              null,
              h('p', { className: 'eyebrow' }, st?.locality || id),
              h('strong', { className: 'live-temp' }, fmt(recent.temperatureC) + '°'),
              h('h3', null, weatherLabel(recent.weatherCode, recent.symbol)),
              h(
                'p',
                null,
                recent.provider +
                  ' · ' +
                  local(recent.dateMeasured) +
                  (data?.stale || Date.parse(recent.expiresAt) < Date.now()
                    ? ' · ' + bi('Cache ancien', 'Stale cache')
                    : ''),
              ),
            ),
            h(WeatherGlyph, { code: recent.weatherCode, size: 96 }),
          )
        : h(
            'p',
            { className: 'muted' },
            err || bi('Chargement des données météo…', 'Loading weather data…'),
          ),
      recent &&
        h(
          'div',
          { className: 'metrics six' },
          ...['humidityPct', 'windSpeedKmh', 'precipitationMm', 'pressureHpa'].map((k) =>
            h(
              'div',
              { key: k, className: 'mini' },
              h('span', null, labels[k]),
              h('strong', null, fmt(recent[k]) + ' ' + units[k]),
            ),
          ),
        ),
      h(
        'p',
        { className: 'muted' },
        h(
          'a',
          { href: 'https://open-meteo.com/', target: '_blank', rel: 'noreferrer' },
          'Open-Meteo (CC BY 4.0)',
        ),
        ' · ',
        h('a', { href: 'https://api.met.no/', target: '_blank', rel: 'noreferrer' }, 'MET Norway'),
      ),
    ),
    w?.hourly?.length > 0 &&
      h(
        Panel,
        { title: bi('Prévisions horaires', 'Hourly forecast') },
        h(
          'div',
          { className: 'weather-strip' },
          w.hourly.map((x) =>
            h(
              'div',
              { key: x.time, className: 'mini' },
              h('span', null, local(x.time.endsWith('Z') ? x.time : x.time + 'Z')),
              h('strong', null, fmt(x.temperature) + '°'),
              h('span', null, weatherLabel(x.code, x.symbol)),
              x.rainChance != null && h('span', null, x.rainChance + '% ' + bi('pluie', 'rain')),
            ),
          ),
        ),
      ),
    w?.daily?.length > 0 &&
      h(
        Panel,
        { title: bi('Prévisions sur 5 jours', '5-day forecast') },
        h(
          'div',
          { className: 'weather-strip' },
          w.daily.map((x) =>
            h(
              'div',
              { key: x.date, className: 'mini' },
              h('span', null, x.date),
              h('strong', null, fmt(x.high) + '° / ' + fmt(x.low) + '°'),
              h('span', null, weatherLabel(x.code)),
              h('span', null, fmt(x.rainChance) + '% ' + bi('pluie', 'rain')),
            ),
          ),
        ),
      ),
    h(
      Panel,
      {
        title: bi('Historique météo réel · 90 jours', 'Real weather archive · 90 days'),
        subtitle: bi(
          'Réanalyse horaire Open-Meteo, enregistrée dans MongoDB.',
          'Hourly Open-Meteo reanalysis, stored in MongoDB.',
        ),
        action: button(
          busy ? bi('Chargement…', 'Loading…') : bi('Charger les 90 jours', 'Load 90 days'),
          async () => {
            setBusy(true);
            setErr('');
            try {
              setArchive(await api('weather/archive/' + encodeURIComponent(id)));
            } catch (e) {
              setErr(e.message);
            } finally {
              setBusy(false);
            }
          },
          { disabled: busy },
        ),
      },
      err && h('p', { className: 'error' }, err),
      archive &&
        h(
          React.Fragment,
          null,
          h(
            'p',
            { className: 'muted' },
            archive.count +
              ' ' +
              bi('valeurs horaires stockées', 'stored hourly values') +
              ' · ' +
              archive.from +
              ' → ' +
              archive.to,
          ),
          h(Table, {
            heads: ['Date', bi('Moyenne °C', 'Mean °C'), 'Max °C', 'Min °C', bi('Pluie mm', 'Rain mm')],
            rows: archive.days.map((d) => [d.date, fmt(d.mean), fmt(d.high), fmt(d.low), fmt(d.rain)]),
          }),
        ),
    ),
  );
}
function WeatherGlyph({ code, size = 76 }) {
  const rain = code >= 51 && code <= 82,
    storm = code >= 95,
    cloud = code >= 1 && code <= 48;
  return h(
    'svg',
    { viewBox: '0 0 100 100', width: size, height: size, 'aria-hidden': true, focusable: false },
    !rain &&
      !storm &&
      h(
        'g',
        { stroke: '#FFD677', strokeWidth: 3.5, strokeLinecap: 'round', fill: 'none' },
        ...[0, 45, 90, 135, 180, 225, 270, 315].map((a) =>
          h('path', { key: a, d: 'M50 11V19', transform: 'rotate(' + a + ' 50 50)' }),
        ),
        h('circle', { cx: 50, cy: 50, r: 24, fill: '#FFD677', stroke: 'none' }),
      ),
    (cloud || rain || storm) &&
      h('path', {
        d: 'M25 72a17 17 0 0 1-2-34 25 25 0 0 1 47-4 19 19 0 0 1 3 38Z',
        fill: '#F3F8FF',
        stroke: '#B8D8FF',
        strokeWidth: 2,
      }),
    (rain || storm) &&
      h(
        'g',
        { stroke: '#A6D9FF', strokeWidth: 4, strokeLinecap: 'round' },
        h('path', { d: 'm36 79-5 9m21-9-5 9m21-9-5 9' }),
      ),
    storm && h('path', { d: 'm55 68-9 15h9l-4 13 15-19H55l6-9Z', fill: '#FFD677' }),
  );
}
function WeatherOverview({ stations, live, liveError, onOpen, onMap }) {
  const [chosen, setChosen] = useState('STA001');
  const cities = ['STA001', 'STA002', 'STA003', 'STA004', 'STA005'];
  const regional = (live?.items || []).filter(
    (x) => cities.includes(x.stationId) && Date.parse(x.expiresAt) > Date.now(),
  );
  const isLab = !regional.length;
  const rows = isLab
    ? stations
        .filter((s) => cities.includes(s._id) && s.latest)
        .map((s) => ({
          ...s.latest,
          provider: s.latest.source === 'simulated' ? bi('Simulation', 'Simulation') : s.latest.source,
          stationId: s._id,
        }))
    : regional;
  const w = rows.find((x) => x.stationId === chosen);
  const name = stations.find((s) => s._id === chosen)?.locality || 'Ngaoundéré';
  const label = bi('Météo en direct', 'Live weather');
  return h(
    'section',
    { className: 'weather-overview', 'aria-label': label },
    h(
      'div',
      { className: 'weather-current' },
      h(
        'div',
        { className: 'weather-current-top' },
        h(
          'span',
          { className: 'weather-kicker' },
          h(Icon, { name: 'location_on', size: 16 }),
          bi('ADAMAOUA · CAMEROUN', 'ADAMAWA · CAMEROON'),
        ),
        h(
          'span',
          { className: 'weather-live-dot' },
          h('i'),
          isLab ? bi('Relevé P05', 'P05 record') : bi('API météo', 'Weather API'),
        ),
      ),
      h(
        'div',
        { className: 'weather-current-main' },
        h(
          'div',
          null,
          h('h1', null, name),
          h('div', { className: 'weather-bigtemp' }, w ? fmt(w.temperatureC) + '°' : '—'),
          h(
            'h3',
            null,
            w
              ? isLab
                ? w.provider
                : weatherLabel(w.weatherCode, w.symbol)
              : bi('Données en attente', 'Awaiting data'),
          ),
          h(
            'p',
            { className: 'weather-feels' },
            w && w.apparentTemperatureC != null
              ? bi('Ressenti ', 'Feels like ') + fmt(w.apparentTemperatureC) + '°'
              : isLab
                ? bi('Dernier relevé enregistré', 'Latest stored record')
                : bi('Conditions actuelles', 'Current conditions'),
          ),
        ),
        isLab
          ? h(Icon, { name: 'sensors', size: 96 })
          : h(WeatherGlyph, { code: w?.weatherCode, size: 112 }),
      ),
      h(
        'div',
        { className: 'weather-current-metrics' },
        ...['humidityPct', 'windSpeedKmh', 'precipitationMm'].map((k) =>
          h(
            'div',
            { key: k },
            h('span', null, labels[k]),
            h('strong', null, w ? fmt(w[k]) + ' ' + units[k] : '—'),
          ),
        ),
      ),
      h(
        'div',
        { className: 'weather-current-foot' },
        h(
          'span',
          null,
          w
            ? w.provider + ' · ' + local(w.dateMeasured)
            : liveError || bi('Actualisation des données…', 'Updating data…'),
        ),
        h(
          'button',
          { type: 'button', className: 'weather-more', onClick: onOpen },
          bi('Prévisions', 'Forecast'),
          h('span', { 'aria-hidden': true }, ' →'),
        ),
      ),
    ),
    h(
      'div',
      { className: 'weather-region' },
      h(
        'div',
        { className: 'weather-region-heading' },
        h(
          'div',
          null,
          h('p', { className: 'eyebrow' }, bi('VUE RÉGIONALE', 'REGIONAL VIEW')),
          h('h2', null, bi('Les cinq départements', 'Five departments')),
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'icon-control',
            onClick: onMap,
            'aria-label': bi('Ouvrir la carte', 'Open map'),
          },
          h(Icon, { name: 'map', size: 22 }),
        ),
      ),
      ...cities.map((id) => {
        const city = stations.find((s) => s._id === id),
          v = rows.find((x) => x.stationId === id);
        return h(
          'button',
          {
            key: id,
            type: 'button',
            className: 'weather-city ' + (chosen === id ? 'weather-city-active' : ''),
            onClick: () => setChosen(id),
            'aria-pressed': chosen === id,
          },
          h(
            'div',
            null,
            h('strong', null, city?.locality || id),
            h('span', null, city?.department || '—'),
          ),
          isLab
            ? h(Icon, { name: 'sensors', size: 24 })
            : h(WeatherGlyph, { code: v?.weatherCode, size: 34 }),
          h('b', null, v ? fmt(v.temperatureC) + '°' : '—'),
        );
      }),
      h(
        'p',
        { className: 'weather-count' },
        isLab
          ? bi(
              'Derniers relevés des cinq stations de référence',
              'Latest data for five reference stations',
            )
          : (live?.available ?? 0) +
              ' / ' +
              (live?.total ?? stations.length) +
              ' ' +
              bi('points météo API', 'API weather points'),
      ),
    ),
  );
}
function App() {
  const [user, setUser] = useState(null),
    [boot, setBoot] = useState(true),
    [tab, setTab] = useState('dashboard'),
    [stations, setStations] = useState([]),
    [alerts, setAlerts] = useState([]),
    [accountRows, setAccounts] = useState([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [note, setNote] = useState(''),
    [selected, setSelected] = useState(null),
    [secret, setSecret] = useState(''),
    [threshold, setThreshold] = useState(null),
    [history, setHistory] = useState([]),
    [stats, setStats] = useState([]),
    [param, setParam] = useState('temperatureC'),
    [filter, setFilter] = useState({
      stationId: 'STA001',
      source: '',
      from: asInput(new Date(Date.now() - 7 * 86400000)),
      to: asInput(new Date(Date.now() + 60000)),
    }),
    [page, setPage] = useState(1),
    [more, setMore] = useState(false),
    [stationForm, setStationForm] = useState(false),
    [dark, setDark] = useState(false);
  const [mobileMore, setMobileMore] = useState(false);
  const [live, setLive] = useState(null);
  const [liveError, setLiveError] = useState('');
  const [nearby, setNearby] = useState(null);
  const [measurementsAvailable, setMeasurementsAvailable] = useState(null);
  const [measurementMode, setMeasurementMode] = useState(null);
  const [hideNotice, setHideNotice] = useState(false);
  const [profile, setProfile] = useState(null);
  const admin = user?.role === 'administrator';
  function report(e) {
    setError(e.message);
    if (e.status === 401) {
      setToken('');
      setUser(null);
    }
  }
  async function run(fn) {
    setBusy(true);
    setError('');
    setNote('');
    try {
      await fn();
    } catch (e) {
      report(e);
    } finally {
      setBusy(false);
    }
  }
  async function refreshWeather() {
    try {
      setLive(await api('weather/network'));
      setLiveError('');
    } catch (e) {
      setLiveError(e.message);
    }
  }
  async function refresh() {
    const [s, a] = await Promise.all([api('stations'), api('alerts')]);
    setStations(s.items);
    setAlerts(a.items);
    setMeasurementsAvailable(s.measurementsAvailable !== false);
    setMeasurementMode(s.measurementMode || null);
    void refreshWeather();
  }
  async function historyLoad(p = 1, f = filter) {
    const query = new URLSearchParams({
      from: utc(f.from),
      to: utc(f.to),
      page: p,
      limit: 50,
      ...(f.stationId ? { stationId: f.stationId } : {}),
      ...(f.source ? { source: f.source } : {}),
    });
    const [rows, agg] = await Promise.all([
      api('measurements?' + query),
      api('measurements/stats?' + query),
    ]);
    setHistory(rows.items);
    setPage(p);
    setMore(rows.hasMore);
    setStats(agg.items);
  }
  useEffect(() => {
    if (!token) {
      setBoot(false);
      return;
    }
    api('auth/me')
      .then((r) => setUser(r.user))
      .catch(() => setToken(''))
      .finally(() => setBoot(false));
  }, []);
  useEffect(() => {
    if (!user) return;
    void run(refresh);
  }, [user]);
  useEffect(() => {
    if (!user) return;
    if (tab === 'history') void run(() => historyLoad(1));
    if (tab === 'users' && admin) void run(async () => setAccounts((await api('users')).items));
    if (tab === 'alerts')
      void run(async () => {
        setAlerts((await api('alerts')).items);
        setThreshold((await api('settings/thresholds')).values);
      });
  }, [tab, user]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  function navigate(t) {
    setMobileMore(false);
    setTab(t);
    window.scrollTo({ top: 0, behavior: 'auto' });
    setError('');
    setNote('');
    setSecret('');
    setStationForm(false);
    setSelected(null);
  }
  function submit(fn) {
    return (e) => {
      e.preventDefault();
      const b = Object.fromEntries(new FormData(e.currentTarget));
      void run(() => fn(b));
    };
  }
  const nav = [
    ['dashboard', 'dashboard', tr('Tableau de bord')],
    ['weather', 'sunny', bi('Météo réelle', 'Live weather')],
    ['stations', 'sensors', 'Stations'],
    ['history', 'history', tr('Historique')],
    ['map', 'map', tr('Carte')],
    ['alerts', 'notifications', tr('Alertes')],
    ['lab', 'science', tr('Labo P05')],
    ...(admin ? [['users', 'group', tr('Comptes')]] : []),
  ];
  if (boot) return h('main', { className: 'loading' }, tr('Connexion au réseau…'));
  if (!user)
    return h(Login, {
      onLogin: (u) => {
        setUser(u);
        setTab('dashboard');
      },
    });
  const active = stations.filter((s) => s.status === 'active'),
    activeAlerts = alerts.filter((a) => a.status === 'active'),
    latest = [...stations]
      .filter((s) => s.latest)
      .sort((a, b) => Date.parse(b.latest.dateMeasured) - Date.parse(a.latest.dateMeasured))[0];
  const stationRows = stations.map((s) => [
    h('button', { type: 'button', className: 'text-link', onClick: () => setProfile(s) }, s.name),
    s.department || s.locality,
    h(Status, { active: s.status === 'active' }),
    s.locationQuality === 'test' ? 'Test' : tr('Référencée'),
    local(s.lastCommunication),
    s.latest
      ? h('span', null, fmt(s.latest.temperatureC) + ' °C · ', h(Source, { value: s.latest.source }))
      : '—',
    admin
      ? h(
          'div',
          { className: 'actions' },
          button(
            tr('Modifier'),
            () => {
              setSelected(s);
              setStationForm(true);
            },
            { secondary: true },
          ),
          button(
            tr('Jeton'),
            () =>
              run(async () => {
                if (!window.confirm(tr('Remplacer le jeton de cette station ?'))) return;
                const r = await api('stations/' + s._id + '/rotate-token', {});
                setSecret(r.stationToken);
              }),
            { secondary: true, disabled: busy },
          ),
        )
      : null,
  ]);
  let content;
  if (tab === 'weather') content = h(WeatherLive, { stations, live, onRefresh: refreshWeather });
  if (tab === 'dashboard')
    content = h(
      React.Fragment,
      null,
      h(WeatherOverview, {
        stations,
        live,
        liveError,
        onOpen: () => navigate('weather'),
        onMap: () => navigate('map'),
      }),
      h(
        'div',
        { className: 'dashboard-section-heading' },
        h('p', { className: 'eyebrow' }, bi('SUPERVISION P05', 'P05 MONITORING')),
        h('h2', null, bi('Réseau de stations', 'Station network')),
      ),
      h(
        'div',
        { className: 'metrics' },
        [
          ['Stations', stations.length],
          [tr('Stations actives'), active.length],
          [
            tr('Stations en panne'),
            measurementsAvailable === false
              ? '—'
              : stations.filter(
                  (s) =>
                    s.status === 'active' &&
                    (!s.latest || Date.now() - Date.parse(s.latest.dateMeasured) >= 3600000),
                ).length,
          ],
          [tr('Dernière mesure'), latest ? fmt(latest.latest.temperatureC) + ' °C' : '—'],
        ].map(([label, value]) =>
          h(
            'div',
            { className: 'metric', key: label },
            h('span', null, label),
            h('strong', null, value),
          ),
        ),
      ),
      latest &&
        h(
          Panel,
          {
            title: tr('Dernière observation · ') + latest.name,
            subtitle: local(latest.latest.dateMeasured) + ' · ' + sourceLabels[latest.latest.source],
          },
          h(
            'div',
            { className: 'metrics six' },
            Object.keys(labels).map((k) =>
              h(
                'div',
                { className: 'mini', key: k },
                h('span', null, labels[k]),
                h('strong', null, fmt(latest.latest[k]) + ' ' + units[k]),
              ),
            ),
          ),
        ),
      h(
        Panel,
        {
          title: tr('Cumuls et moyennes'),
          subtitle: bi(
            'Sélectionnez une station et un mois pour analyser les observations enregistrées.',
            'Select a station and month to analyze stored observations.',
          ),
          action: button(tr('Analyser'), () => navigate('lab'), { secondary: true }),
        },
        h(DashboardStats, { stations }),
      ),
      h(
        Panel,
        {
          title: tr('Réseau de stations'),
          action: button(tr('Voir toutes'), () => navigate('stations'), { secondary: true }),
        },
        h(
          'div',
          { className: 'station-grid' },
          stations
            .slice(0, 6)
            .map((s) =>
              h(
                'article',
                { className: 'station-tile', key: s._id },
                h(
                  'div',
                  { className: 'tile-top' },
                  h('span', { className: 'round-icon' }, h(Icon, { name: 'location_on' })),
                  h(Status, { active: s.status === 'active' }),
                ),
                h('h3', null, s.name),
                h(
                  'p',
                  { className: 'muted' },
                  s.locationQuality === 'test' ? tr('Emplacement de test') : s.locality,
                ),
                h('strong', { className: 'temperature' }, fmt(s.latest?.temperatureC) + '°'),
                s.latest && h(Source, { value: s.latest.source }),
                h('p', { className: 'muted' }, local(s.latest?.dateMeasured)),
              ),
            ),
        ),
        !stations.length && h('p', { className: 'empty' }, tr('Créez une station pour commencer.')),
      ),
      h(
        Panel,
        { title: tr('Alertes récentes') },
        activeAlerts
          .slice(0, 4)
          .map((a) =>
            h(
              'div',
              { className: 'alert-row', key: a._id },
              h('span', { className: 'round-icon warning' }, h(Icon, { name: 'warning' })),
              h(
                'div',
                null,
                h('strong', null, alertLabels[a.type] || a.type),
                h('p', { className: 'muted' }, a.stationId + ' · ' + local(a.createdAt)),
              ),
              h(Source, { value: a.source }),
            ),
          ),
        !activeAlerts.length &&
          h('p', { className: 'empty' }, tr('Aucune alerte active dans les résultats.')),
      ),
    );
  if (tab === 'stations')
    content = h(
      React.Fragment,
      null,
      h(
        Panel,
        {
          title: tr('Stations météorologiques'),
          subtitle: tr('Coordonnées GeoJSON : longitude puis latitude.'),
          action: admin
            ? button(tr('Ajouter une station'), () => {
                setSelected(null);
                setStationForm(true);
              })
            : null,
        },
        h(Table, {
          heads: [
            'Station',
            tr('Département'),
            tr('Statut'),
            tr('Coordonnées'),
            tr('Dernier contact'),
            tr('Dernière mesure'),
            'Actions',
          ],
          rows: stationRows,
        }),
      ),
      profile &&
        h(
          Panel,
          {
            title: tr('Fiche · ') + profile.name,
            subtitle: profile.department + ' · ' + profile._id,
            action: button(tr('Fermer'), () => setProfile(null), { secondary: true }),
          },
          h(
            'p',
            null,
            tr('Fréquence : ') +
              (profile.samplingMinutes || 5) +
              tr(' minutes · coordonnées ') +
              (profile.locationQuality === 'test' ? 'de test' : tr('référencées')),
          ),
          h(Table, {
            heads: [tr('Capteur'), tr('Unité')],
            rows: (profile.sensors || []).map((s) => [s.type, s.unit]),
          }),
          h('h3', null, 'Maintenance'),
          h(Table, {
            heads: ['Date', 'Type', 'Note', tr('Origine')],
            rows: (profile.maintenance || []).map((m) => [local(m.date), m.type, m.note, m.source]),
          }),
          admin &&
            h(
              'form',
              {
                className: 'form-grid',
                onSubmit: submit(async (b) => {
                  await api('stations/' + profile._id + '/maintenance', b);
                  const data = await api('stations/' + profile._id);
                  setProfile(data.station);
                  await refresh();
                  setNote(tr('Maintenance ajoutée.'));
                }),
              },
              field('Type', 'type'),
              field('Note', 'note'),
              h('button', { className: 'button', disabled: busy }, tr('Ajouter une maintenance')),
            ),
        ),
      secret &&
        h(
          'div',
          { className: 'secret' },
          h('strong', null, tr('Jeton de station — à conserver maintenant')),
          h('code', null, secret),
          button(tr('Masquer'), () => setSecret(''), { secondary: true }),
        ),
      admin &&
        stationForm &&
        h(
          Panel,
          { title: selected ? tr('Modifier ') + selected._id : tr('Nouvelle station') },
          h(
            'form',
            {
              key: selected ? selected._id : 'new',
              className: 'form-grid',
              onSubmit: submit(async (b) => {
                const payload = {
                  _id: b.id,
                  name: b.name,
                  locality: b.locality,
                  department: b.department,
                  sensors: [
                    { type: 'temperature', unit: '°C' },
                    { type: 'humidity', unit: '%' },
                    { type: 'rain', unit: 'mm' },
                    { type: 'wind', unit: 'km/h' },
                    ...(b.pressure ? [{ type: 'pressure', unit: 'hPa' }] : []),
                    ...(b.direction ? [{ type: 'windDirection', unit: '°' }] : []),
                  ],
                  coordinates: { type: 'Point', coordinates: [Number(b.lon), Number(b.lat)] },
                  status: b.status,
                  locationQuality: b.quality,
                  locationReference: b.reference,
                  installationDate: utc(b.installationDate),
                };
                const r = await api(
                  'stations' + (selected ? '/' + selected._id : ''),
                  payload,
                  selected ? 'PATCH' : 'POST',
                );
                if (r.stationToken) setSecret(r.stationToken);
                setStationForm(false);
                setNote(tr('Station enregistrée.'));
                await refresh();
              }),
            },
            field(tr('Identifiant'), 'id', 'text', selected ? selected._id : '', {
              readOnly: !!selected,
              pattern: '[A-Z0-9_-]{2,40}',
            }),
            field(tr('Nom'), 'name', 'text', selected?.name || ''),
            field(tr('Localité'), 'locality', 'text', selected?.locality || ''),
            select(
              tr('Département'),
              'department',
              ['Vina', 'Mbéré', 'Djérem', 'Mayo-Banyo', 'Faro-et-Déo'].map((d) => [d, d]),
              selected?.department || 'Vina',
            ),
            h(
              'label',
              { className: 'field' },
              h('input', {
                type: 'checkbox',
                name: 'pressure',
                defaultChecked: !!selected?.sensors?.some((s) => s.type === 'pressure'),
              }),
              tr('Capteur de pression'),
            ),
            h(
              'label',
              { className: 'field' },
              h('input', {
                type: 'checkbox',
                name: 'direction',
                defaultChecked: !!selected?.sensors?.some((s) => s.type === 'windDirection'),
              }),
              tr('Girouette'),
            ),
            field('Longitude', 'lon', 'number', selected?.coordinates.coordinates[0] ?? 13.5833, {
              step: 'any',
              min: -180,
              max: 180,
            }),
            field('Latitude', 'lat', 'number', selected?.coordinates.coordinates[1] ?? 7.3167, {
              step: 'any',
              min: -90,
              max: 90,
            }),
            select(
              tr('Statut'),
              'status',
              [
                ['active', tr('Active')],
                ['inactive', tr('Inactive')],
              ],
              selected?.status || 'active',
            ),
            field(
              tr('Installation · heure Cameroun'),
              'installationDate',
              'datetime-local',
              asInput(selected ? new Date(selected.installationDate) : new Date()),
            ),
            select(
              tr('Qualité des coordonnées'),
              'quality',
              [
                ['test', tr('Test / démonstration')],
                ['verified', tr('Référencées')],
              ],
              selected?.locationQuality || 'test',
            ),
            field(
              tr('Référence géographique (si vérifiée)'),
              'reference',
              'text',
              selected?.locationReference || '',
              { required: false },
            ),
            h(
              'div',
              { className: 'actions' },
              h('button', { className: 'button', disabled: busy }, tr('Enregistrer')),
              button(tr('Annuler'), () => setStationForm(false), { secondary: true }),
            ),
          ),
        ),
      admin &&
        h(
          Panel,
          {
            title: tr('Saisie et simulation'),
            subtitle: tr('Les données de test ne sont pas des observations météorologiques réelles.'),
          },
          h(
            'form',
            {
              className: 'form-grid',
              onSubmit: submit(async (b) => {
                const m = { stationId: b.stationId, dateMeasured: utc(b.time), source: b.source, units };
                for (const k of Object.keys(units)) m[k] = b[k] === '' ? null : Number(b[k]);
                const result = await api('measurements', m);
                setNote(
                  result.duplicate
                    ? tr('Mesure déjà enregistrée.')
                    : tr('Mesure enregistrée et règles d’alerte évaluées.'),
                );
                await refresh();
              }),
            },
            select(
              tr('Station active'),
              'stationId',
              active.map((s) => [s._id, s.name]),
              active[0]?._id || '',
            ),
            select(
              tr('Origine'),
              'source',
              [
                ['simulated', tr('Simulation')],
                ['manual', tr('Saisie manuelle')],
              ],
              'simulated',
            ),
            field(tr('Horodatage · Cameroun'), 'time', 'datetime-local', asInput(new Date())),
            ...Object.keys(labels).map((k, i) =>
              field(labels[k] + ' (' + units[k] + ')', k, 'number', [26, 65, 0, 14, '', ''][i], {
                step: 'any',
                required: i < 4,
              }),
            ),
            h(
              'button',
              { className: 'button', disabled: busy || !active.length },
              tr('Envoyer la mesure'),
            ),
          ),
          h(
            'div',
            { className: 'actions' },
            button(
              tr('Générer une mesure de test'),
              () =>
                run(async () => {
                  if (!active.length) return;
                  const m = {
                    stationId: active[0]._id,
                    dateMeasured: new Date().toISOString(),
                    source: 'simulated',
                    units,
                    temperatureC: Math.round((18 + Math.random() * 23) * 10) / 10,
                    humidityPct: 40 + Math.round(Math.random() * 50),
                    precipitationMm: Math.round(Math.random() * 60),
                    windSpeedKmh: Math.round(Math.random() * 80),
                    windDirectionDeg: active[0].sensors?.some((s) => s.type === 'windDirection')
                      ? Math.floor(Math.random() * 360)
                      : null,
                    pressureHpa: active[0].sensors?.some((s) => s.type === 'pressure') ? 900 : null,
                  };
                  await api('measurements', m);
                  setNote(tr('Mesure simulée enregistrée : ') + active[0].name);
                  await refresh();
                }),
              { secondary: true, disabled: busy || !active.length },
            ),
          ),
        ),
    );
  if (tab === 'lab') content = h(DistributedLab, { stations, admin, run, busy });
  if (tab === 'history')
    content = h(
      React.Fragment,
      null,
      h(
        Panel,
        {
          title: tr('Historique et statistiques'),
          subtitle: tr('Filtres UTC côté serveur · affichage en heure du Cameroun.'),
        },
        h(
          'form',
          {
            className: 'form-grid',
            onSubmit: (e) => {
              e.preventDefault();
              void run(() => historyLoad(1));
            },
          },
          select(
            'Station',
            'stationId',
            stations.length ? stations.map((s) => [s._id, s.name]) : [['STA001', 'STA001']],
            filter.stationId,
            { onChange: (e) => setFilter({ ...filter, stationId: e.target.value }) },
          ),
          select(
            tr('Origine'),
            'source',
            [['', tr('Toutes')], ...['simulated', 'manual', 'sensor'].map((s) => [s, sourceLabels[s]])],
            filter.source,
            { onChange: (e) => setFilter({ ...filter, source: e.target.value }) },
          ),
          ...['from', 'to'].map((k) =>
            h(
              'label',
              { className: 'field', key: k },
              k === 'from' ? tr('Du') : tr('Au'),
              h('input', {
                type: 'datetime-local',
                required: true,
                value: filter[k],
                onChange: (e) => setFilter({ ...filter, [k]: e.target.value }),
              }),
            ),
          ),
          select(tr('Paramètre du graphique'), 'parameter', Object.entries(labels), param, {
            onChange: (e) => setParam(e.target.value),
          }),
          h('button', { className: 'button', disabled: busy }, tr('Appliquer les filtres')),
        ),
      ),
      h(
        Panel,
        {
          title: tr('Tendance · ') + labels[param],
          subtitle: tr('Courbe des mesures de la page affichée (50 maximum).'),
        },
        h(Trend, { rows: history, parameter: param }),
      ),
      h(
        Panel,
        {
          title: bi('Statistiques des mesures', 'Measurement statistics'),
          subtitle: tr('Période filtrée · groupes distincts par station et origine.'),
        },
        h(Table, {
          heads: [
            'Station',
            tr('Origine'),
            tr('Nombre'),
            tr('Moyenne ') + units[param],
            'Minimum',
            'Maximum',
          ],
          rows: stats.map((s) => [
            s._id.stationId,
            h(Source, { value: s._id.source }),
            s.count,
            fmt(s[param]),
            fmt(s[param + 'Min']),
            fmt(s[param + 'Max']),
          ]),
        }),
      ),
      h(
        Panel,
        {
          title: 'Observations',
          action: h(
            'div',
            { className: 'actions' },
            button(tr('Précédent'), () => run(() => historyLoad(page - 1)), {
              secondary: true,
              disabled: page <= 1 || busy,
            }),
            h('span', null, 'Page ' + page),
            button(tr('Suivant'), () => run(() => historyLoad(page + 1)), {
              secondary: true,
              disabled: !more || busy,
            }),
          ),
        },
        h(Table, {
          heads: [
            'Station',
            'Date',
            tr('Origine'),
            ...Object.keys(labels).map((k) => labels[k] + ' ' + units[k]),
          ],
          rows: history.map((m) => [
            m.metadata.stationId,
            local(m.dateMeasured),
            h(Source, { value: m.source }),
            ...Object.keys(labels).map((k) => fmt(m[k])),
          ]),
        }),
      ),
    );
  if (tab === 'map')
    content = h(
      React.Fragment,
      null,
      h(
        Panel,
        {
          title: tr('Carte du réseau'),
          subtitle: tr(
            'Les emplacements de test ne représentent pas des stations physiques confirmées.',
          ),
        },
        h(MapView, {
          stations: nearby === null ? stations : stations.filter((s) => nearby.includes(s._id)),
          live,
        }),
        h(
          'p',
          { className: 'muted' },
          bi(
            'Bleu : météo API disponible · Vert : point actif · Gris : inactif. Cliquez sur un point.',
            'Blue: API weather available · Green: active point · Gray: inactive. Click a point.',
          ),
        ),
      ),
      h(
        Panel,
        {
          title: tr('Recherche de proximité'),
          subtitle: tr('Requête MongoDB sur l’index géospatial 2dsphere.'),
        },
        h(
          'form',
          {
            className: 'form-grid',
            onSubmit: submit(async (b) => {
              const data = await api('stations/near?' + new URLSearchParams(b));
              setNearby(data.items.map((s) => s._id));
              setNote(data.items.length + ' station(s) dans le rayon.');
            }),
          },
          field('Longitude', 'lon', 'number', 13.5833, { step: 'any', min: -180, max: 180 }),
          field('Latitude', 'lat', 'number', 7.3167, { step: 'any', min: -90, max: 90 }),
          field(tr('Rayon (km)'), 'km', 'number', 50, { min: 1, max: 500 }),
          h('button', { className: 'button', disabled: busy }, tr('Rechercher')),
          button(tr('Toutes les stations'), () => setNearby(null), { secondary: true }),
        ),
      ),
    );
  if (tab === 'alerts')
    content = h(
      React.Fragment,
      null,
      h(
        Panel,
        {
          title: tr('Alertes'),
          subtitle: tr('Seuils de démonstration, non officiels.'),
          action: admin
            ? button(
                tr('Détecter les stations silencieuses'),
                () =>
                  run(async () => {
                    const r = await api('alerts/scan', {});
                    setNote(r.silent + ' station(s) silencieuse(s) sur ' + r.checked);
                    await refresh();
                  }),
                { secondary: true, disabled: busy },
              )
            : null,
        },
        h(Table, {
          heads: [
            tr('Événement'),
            'Station',
            tr('Origine'),
            tr('Valeur / seuil'),
            'Date',
            tr('Statut'),
            'Action',
          ],
          rows: alerts.map((a) => [
            alertLabels[a.type] || a.type,
            a.stationId,
            h(Source, { value: a.source }),
            fmt(a.observedValue) + ' / ' + fmt(a.threshold) + ' ' + a.unit,
            local(a.createdAt),
            a.status === 'active' ? tr('Active') : tr('Clôturée'),
            admin && a.status === 'active'
              ? button(
                  tr('Clôturer'),
                  () =>
                    run(async () => {
                      await api('alerts/' + a._id, { status: 'resolved' }, 'PATCH');
                      await refresh();
                    }),
                  { secondary: true, disabled: busy },
                )
              : '—',
          ]),
        }),
      ),
      threshold &&
        h(
          Panel,
          { title: tr('Seuils configurables'), subtitle: tr('À faire valider par l’encadreur.') },
          h(
            'form',
            {
              className: 'form-grid',
              key: JSON.stringify(threshold),
              onSubmit: submit(async (b) => {
                const r = await api(
                  'settings/thresholds',
                  {
                    ...Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Number(v)])),
                    silentMinutes: 60,
                  },
                  'PATCH',
                );
                setThreshold(r.values);
                setNote(tr('Seuils enregistrés.'));
              }),
            },
            ...Object.keys(threshold).map((k) =>
              field(
                k === 'silentMinutes'
                  ? tr('Silence (60 minutes)')
                  : k === 'droughtRainMm'
                    ? tr('Sécheresse (mm sur 7 jours)')
                    : labels[k] + ' (' + units[k] + ')',
                k,
                'number',
                threshold[k],
                { step: 'any', disabled: !admin, readOnly: k === 'silentMinutes' },
              ),
            ),
            admin && h('button', { className: 'button', disabled: busy }, tr('Enregistrer les seuils')),
          ),
        ),
    );
  if (tab === 'users' && admin)
    content = h(
      React.Fragment,
      null,
      h(
        Panel,
        { title: bi('Changer mon mot de passe', 'Change my password') },
        h(
          'form',
          {
            className: 'form-grid',
            onSubmit: submit(async (b) => {
              await api('auth/password', b);
              setNote(bi('Mot de passe modifié.', 'Password changed.'));
            }),
          },
          field(bi('Mot de passe actuel', 'Current password'), 'currentPassword', 'password', '', {
            autoComplete: 'current-password',
          }),
          field(bi('Nouveau mot de passe', 'New password'), 'newPassword', 'password', '', {
            minLength: 12,
            maxLength: 128,
            autoComplete: 'new-password',
          }),
          h(
            'button',
            { className: 'button', disabled: busy },
            bi('Modifier le mot de passe', 'Change password'),
          ),
        ),
      ),
      h(
        Panel,
        { title: tr('Comptes et autorisations') },
        h(Table, {
          heads: [tr('Nom'), tr('E-mail'), tr('Rôle'), tr('Statut'), 'Actions'],
          rows: accountRows.map((u) => [
            u.name,
            u.email,
            u.role,
            h(Status, { active: u.active }),
            u._id === user._id
              ? tr('Votre compte')
              : h(
                  'div',
                  { className: 'actions' },
                  button(
                    u.active ? tr('Désactiver') : tr('Activer'),
                    () =>
                      run(async () => {
                        await api('users/' + u._id, { active: !u.active }, 'PATCH');
                        setAccounts((await api('users')).items);
                      }),
                    { secondary: true, disabled: busy },
                  ),
                  button(
                    u.role === 'observer' ? tr('Administrateur') : tr('Observateur'),
                    () =>
                      run(async () => {
                        if (!window.confirm(tr('Modifier ce rôle ?'))) return;
                        await api(
                          'users/' + u._id,
                          { role: u.role === 'observer' ? 'administrator' : 'observer' },
                          'PATCH',
                        );
                        setAccounts((await api('users')).items);
                      }),
                    { secondary: true, disabled: busy },
                  ),
                ),
          ]),
        }),
      ),
      h(
        Panel,
        { title: tr('Créer un compte') },
        h(
          'form',
          {
            className: 'form-grid',
            onSubmit: submit(async (b) => {
              await api('users', b);
              setAccounts((await api('users')).items);
              setNote(tr('Compte créé.'));
            }),
          },
          field(tr('Nom'), 'name'),
          field(tr('E-mail'), 'email', 'email'),
          field(tr('Mot de passe (12 caractères minimum)'), 'password', 'password', '', {
            minLength: 12,
            autoComplete: 'new-password',
          }),
          select(
            tr('Rôle'),
            'role',
            [
              ['observer', tr('Observateur')],
              ['administrator', tr('Administrateur')],
            ],
            'observer',
          ),
          h('button', { className: 'button', disabled: busy }, tr('Créer')),
        ),
      ),
    );
  return h(
    'div',
    { className: 'app-shell' },
    h(
      'aside',
      { className: 'sidebar' },
      h(
        'div',
        { className: 'brand' },
        h('span', { className: 'brand-mark' }, h(Icon, { name: 'sunny', size: 30 })),
        h('div', null, h('strong', null, 'Adamaoua'), h('small', null, 'WEATHER · P05')),
      ),
      h(
        'nav',
        { 'aria-label': 'Navigation' },
        nav.map(([key, icon, label]) =>
          h(
            'button',
            {
              type: 'button',
              key,
              className: 'nav-item ' + (tab === key ? 'selected' : ''),
              'aria-current': tab === key ? 'page' : undefined,
              onClick: () => navigate(key),
            },
            h('span', null, h(Icon, { name: icon })),
            label,
          ),
        ),
      ),
      h(
        'div',
        { className: 'side-footer' },
        h('strong', null, user.name),
        h('small', null, admin ? tr('Administrateur') : tr('Observateur')),
        button(
          tr('Déconnexion'),
          () =>
            run(async () => {
              await api('auth/logout', {});
              setToken('');
              setUser(null);
            }),
          { secondary: true },
        ),
      ),
    ),
    h(
      'main',
      { className: 'workspace' },
      h(
        'header',
        { className: 'topbar' },
        h(
          'div',
          null,
          h('p', { className: 'eyebrow' }, 'P05 / ADAMAOUA WEATHER'),
          h('h2', null, nav.find((n) => n[0] === tab)?.[2]),
        ),
        h(
          'div',
          { className: 'actions' },
          h(LanguageSwitch),
          button(h(Icon, { name: dark ? 'sunny' : 'dark_mode', size: 20 }), () => setDark(!dark), {
            secondary: true,
          }),
          button(
            tr('Actualiser'),
            () =>
              run(async () => {
                await refresh();
                if (tab === 'history') await historyLoad(page);
              }),
            { secondary: true, disabled: busy },
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'button secondary mobile-logout',
              onClick: () =>
                run(async () => {
                  await api('auth/logout', {});
                  setToken('');
                  setUser(null);
                }),
            },
            tr('Sortir'),
          ),
        ),
      ),
      h(
        'div',
        { className: 'prototype-note' },
        tr('Prototype académique · les simulations et coordonnées de test sont signalées.'),
      ),
      !hideNotice &&
        (measurementMode === 'mongodb' || measurementsAvailable === false) &&
        h(
          'div',
          {
            className: 'prototype-note',
            role: 'status',
            style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
          },
          h(
            'span',
            null,
            measurementMode === 'mongodb'
              ? bi(
                  'Mode démonstration MongoDB · Cassandra hors ligne. Les mesures simulées sont enregistrées.',
                  'MongoDB demo mode · Cassandra offline. Simulated measurements are stored.',
                )
              : bi('Cassandra indisponible.', 'Cassandra unavailable.'),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'button secondary',
              title: bi('Fermer', 'Dismiss'),
              'aria-label': bi('Fermer', 'Dismiss'),
              onClick: () => setHideNotice(true),
              style: { padding: 4, minHeight: 28 },
            },
            h(Icon, { name: 'close', size: 18 }),
          ),
        ),
      busy && h('p', { className: 'muted', role: 'status' }, tr('Chargement…')),
      error && h('p', { className: 'error', role: 'alert' }, error),
      note && h('p', { className: 'success', role: 'status' }, note),
      content,
      h(
        'footer',
        null,
        tr('P05 · Cassandra + MongoDB · Adamaoua · Heure locale UTC+1 · '),
        h('a', { href: '/livrables.html' }, tr('Livrables')),
      ),
    ),
    mobileMore &&
      h(
        'div',
        { className: 'mobile-sheet-overlay', onClick: () => setMobileMore(false) },
        h(
          'section',
          {
            className: 'mobile-sheet',
            role: 'dialog',
            'aria-modal': true,
            'aria-label': bi('Autres rubriques', 'More sections'),
            onClick: (e) => e.stopPropagation(),
          },
          h('div', { className: 'sheet-handle' }),
          h(
            'div',
            { className: 'weather-region-heading' },
            h('h2', null, bi('Explorer WeatherLab', 'Explore WeatherLab')),
            h(
              'button',
              {
                type: 'button',
                className: 'icon-control',
                onClick: () => setMobileMore(false),
                'aria-label': bi('Fermer', 'Close'),
              },
              h(Icon, { name: 'close' }),
            ),
          ),
          ...nav
            .filter((n) => !['dashboard', 'weather', 'map', 'stations'].includes(n[0]))
            .map(([key, icon, label]) =>
              h(
                'button',
                {
                  key,
                  type: 'button',
                  className: 'nav-item ' + (tab === key ? 'selected' : ''),
                  onClick: () => navigate(key),
                },
                h(Icon, { name: icon }),
                label,
              ),
            ),
          h(
            'a',
            { className: 'nav-item', href: '/livrables.html' },
            bi('Rapport et présentation', 'Report and presentation'),
          ),
          h(
            'div',
            { className: 'sheet-settings' },
            h(LanguageSwitch),
            button(bi('Thème', 'Theme'), () => setDark(!dark), { secondary: true }),
            button(
              tr('Déconnexion'),
              () =>
                run(async () => {
                  await api('auth/logout', {});
                  setToken('');
                  setUser(null);
                  setMobileMore(false);
                }),
              { secondary: true },
            ),
          ),
        ),
      ),
    h(
      'nav',
      { className: 'mobile-nav', 'aria-label': tr('Navigation mobile') },
      ...nav
        .filter((n) => ['dashboard', 'weather', 'map', 'stations'].includes(n[0]))
        .map(([key, icon, label]) =>
          h(
            'button',
            {
              type: 'button',
              key,
              className: tab === key ? 'selected' : '',
              'aria-current': tab === key ? 'page' : undefined,
              onClick: () => navigate(key),
            },
            h(Icon, { name: icon, size: 22 }),
            h(
              'small',
              null,
              key === 'dashboard'
                ? bi('Accueil', 'Home')
                : key === 'weather'
                  ? bi('Météo', 'Weather')
                  : label,
            ),
          ),
        ),
      h(
        'button',
        {
          type: 'button',
          className:
            mobileMore || !['dashboard', 'weather', 'map', 'stations'].includes(tab) ? 'selected' : '',
          'aria-expanded': mobileMore,
          onClick: () => setMobileMore((v) => !v),
        },
        h(Icon, { name: 'dashboard', size: 22 }),
        h('small', null, bi('Plus', 'More')),
      ),
    ),
  );
}
createRoot(document.getElementById('root')).render(h(App));
