// WeatherLab — JavaScript simple : rechercher, afficher, sauvegarder, consulter.
const byId = (id) => document.getElementById(id);
function createVisitorId() {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : 'student-' + Date.now().toString(36) + Math.random().toString(36).slice(2);
}
let visitor;
try {
  visitor = localStorage.getItem('weatherlab-visitor') || createVisitorId();
  localStorage.setItem('weatherlab-visitor', visitor);
} catch {
  // La météo reste accessible même quand le navigateur bloque le stockage local.
  visitor = createVisitorId();
}

// Coordonnées confirmées par le service de géolocalisation Open-Meteo.
// Un clic suffit pour les trois villes utilisées dans l'exposé.
const quickCities = {
  'Douala': { name: 'Douala', country: 'Cameroun', region: 'Littoral', lat: 4.04827, lon: 9.70428 },
  'Yaoundé': { name: 'Yaoundé', country: 'Cameroun', region: 'Centre', lat: 3.86667, lon: 11.51667 },
  'Ngaoundéré': { name: 'Ngaoundéré', country: 'Cameroun', region: 'Adamaoua', lat: 7.32765, lon: 13.58472 }
};
let currentCity = quickCities.Douala;
let mongoReady = false;
let cassandraReady = false;
let favorites = [];
let requestNumber = 0;
let displayedWeather = null;
let unit = 'C';
try { unit=localStorage.getItem('weatherlab-unit')==='F'?'F':'C'; } catch {}

async function request(url, options = {}) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(16000),
    ...options,
    headers: { 'x-visitor-id': visitor, ...(options.body ? { 'Content-Type': 'application/json' } : {}) }
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Une erreur est survenue.');
  return body;
}

function notice(message) {
  byId('notice').textContent = message;
  byId('notice').hidden = !message;
}

function formatTemperature(value) {
  return value == null || !Number.isFinite(Number(value)) ? '—' : Math.round(unit==='F'?Number(value)*9/5+32:Number(value)) + '°';
}

function weatherType(code) {
  if (code === 0) return ['☀️', 'Ciel dégagé'];
  if (code === 1 || code === 2) return ['🌤️', 'Partiellement nuageux'];
  if (code === 3) return ['☁️', 'Nuageux'];
  if (code === 45 || code === 48) return ['🌫️', 'Brouillard'];
  if (code >= 51 && code <= 67) return ['🌦️', 'Pluie légère'];
  if ([71, 73, 75, 77, 85, 86].includes(code)) return ['❄️', 'Neige'];
  if (code >= 95) return ['⛈️', 'Orage'];
  if (code >= 80 && code <= 82) return ['🌧️', 'Pluie'];
  return ['⛅', 'Temps variable'];
}

function renderForecast(days) {
  const root = byId('forecast-list');
  root.replaceChildren();
  days.slice(0, 7).forEach((day, index) => {
    const date = index === 0 ? "Aujourd'hui" : new Date(day.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long' });
    const [symbol, text] = weatherType(day.code);
    const row = document.createElement('div');
    row.className = 'forecast-day';
    const label = document.createElement('strong');
    label.className = 'day-label';
    label.textContent = date.charAt(0).toUpperCase() + date.slice(1);
    const condition = document.createElement('span');
    condition.className = 'day-condition';
    const icon = document.createElement('span');
    icon.textContent = symbol;
    condition.append(icon, document.createTextNode(text));
    const temperatures = document.createElement('span');
    temperatures.className = 'day-temperature';
    const high = document.createElement('strong');
    high.textContent = formatTemperature(day.high);
    const low = document.createElement('small');
    low.textContent = formatTemperature(day.low);
    temperatures.append(high, low);
    const rain=document.createElement('span'); rain.className='day-rain'; rain.textContent=day.rain==null?'—':day.rain+' %'; rain.setAttribute('aria-label','Probabilité de pluie '+rain.textContent);
    row.append(label, condition, rain, temperatures);
    root.appendChild(row);
  });
}

function renderWeather(data) {
  const now=data.current, today=data.days?.[0]||{};
  const [symbol,label]=weatherType(now.weather_code);
  byId('temperature').textContent=formatTemperature(now.temperature_2m).replace('°','');
  byId('degree').textContent='°'+unit;
  byId('weather-icon').textContent=now.is_day===0&&now.weather_code===0?'🌙':symbol;
  document.querySelector('.current-weather').classList.toggle('night',now.is_day===0);
  byId('description').textContent=label;
  byId('feels-like').textContent='Ressenti : '+formatTemperature(now.apparent_temperature)+(now.apparent_temperature==null?'':unit);
  byId('minmax').textContent='Max. '+formatTemperature(today.high)+' · Min. '+formatTemperature(today.low);
  byId('weather-date').textContent=new Date(now.time.slice(0,10)+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
  byId('humidity').textContent=now.relative_humidity_2m==null?'—':now.relative_humidity_2m+' %';
  byId('wind').textContent=now.wind_speed_10m==null?'—':now.wind_speed_10m+' km/h';
  byId('rain').textContent=now.precipitation==null?'—':now.precipitation+' mm';
  byId('pressure').textContent=now.surface_pressure==null?'—':Math.round(now.surface_pressure)+' hPa';
  byId('uv').textContent=today.uv==null?'—':String(today.uv);
  byId('sun-times').textContent=today.sunrise&&today.sunset?today.sunrise.slice(11,16)+' / '+today.sunset.slice(11,16):'—';
  byId('updated').textContent='Données du '+now.time.slice(0,10)+' à '+now.time.slice(11,16)+' · Open-Meteo · '+(data.timezone||'heure locale');
  renderForecast(data.days||[]);
  const root=byId('hourly-list');root.replaceChildren();
  for(const h of (data.hours||[]).slice(0,24)){
    const tile=document.createElement('div');tile.className='hour-tile';
    const time=document.createElement('span');time.textContent=h.time.slice(11,16);
    const icon=document.createElement('span');icon.className='hour-icon';icon.textContent=weatherType(h.code)[0];icon.setAttribute('aria-label',weatherType(h.code)[1]);
    const temp=document.createElement('strong');temp.textContent=formatTemperature(h.temperature);
    const rain=document.createElement('span');rain.textContent=h.rain==null?'—':'☂ '+h.rain+' %';
    tile.append(time,icon,temp,rain);root.appendChild(tile);
  }
}
function resetWeather(){
  displayedWeather=null;
  for(const id of ['temperature','humidity','wind','rain','pressure','uv','sun-times','minmax','weather-date'])byId(id).textContent='—';
  byId('weather-icon').textContent='⛅';byId('updated').textContent='Source : Open-Meteo';
  byId('forecast-list').textContent='Chargement…';byId('hourly-list').textContent='Chargement…';
}
async function loadWeather() {
  const number=++requestNumber, city=currentCity;
  resetWeather(); byId('city-name').textContent=city.name+(city.country?', '+city.country:'');
  byId('description').textContent='Chargement…';byId('feels-like').textContent='';notice('');
  updateSaveButton();byId('refresh-button').disabled=true;
  try{
    const qs=new URLSearchParams({lat:city.lat,lon:city.lon,name:city.name});
    const data=await request('/api/weather?'+qs);
    if(number!==requestNumber)return;
    if(!data.current||!Array.isArray(data.days)||!Array.isArray(data.hours))throw new Error('Réponse météo incomplète.');
    displayedWeather=data;renderWeather(data);
    void loadHistory(number);
  }catch(error){
    if(number!==requestNumber)return;
    byId('description').textContent='Météo indisponible';byId('forecast-list').textContent='Prévisions indisponibles.';byId('hourly-list').textContent='Prévisions indisponibles.';
    notice('Impossible de récupérer la météo. Réessayez avec Actualiser.');
  }finally{if(number===requestNumber)byId('refresh-button').disabled=false;}
}

function showCityChoices(cities) {
  const box = byId('city-results');
  box.replaceChildren();
  cities.slice(0, 5).forEach((city) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'city-option';
    const name = document.createElement('strong');
    name.textContent = city.name;
    const place = document.createElement('small');
    place.textContent = [city.region, city.country].filter(Boolean).join(', ');
    button.append(name, place);
    button.addEventListener('click', () => {
      box.hidden = true;
      currentCity = city;
      byId('city-search').value = '';
      loadWeather();
    });
    box.appendChild(button);
  });
  box.hidden = false;
  box.querySelector('button')?.focus();
}

async function searchCity(name) {
  byId('city-results').hidden = true;
  const input = name.trim();
  if (input.length < 2) return notice('Entre au moins deux lettres.');
  const button = byId('search-button');
  button.disabled = true;
  button.textContent = 'Recherche...';
  notice('');
  try {
    const data = await request('/api/search?q=' + encodeURIComponent(input));
    if (!data.cities.length) throw new Error('Ville introuvable. Essaie un autre nom.');
    const matches = data.cities;
    // Plusieurs villes peuvent porter le même nom. L'étudiant choisit la bonne.
    showCityChoices(matches);
  } catch (error) { notice(error.message); }
  finally { button.disabled = false; button.textContent = 'Rechercher'; }
}

function showStatus(elementId, state) {
  const element = byId(elementId);
  element.className = 'status ' + (state === 'connected' ? 'ok' : 'no');
  element.textContent = state === 'connected' ? '● Connecté' : state === 'not configured' ? 'Non configuré' : '● Hors ligne';
}

async function checkDatabases() {
  try {
    const status = await request('/api/health');
    mongoReady = status.mongo === 'connected';
    cassandraReady = status.cassandra === 'connected';
    showStatus('mongo-status', status.mongo);
    showStatus('cassandra-status', status.cassandra);
    byId('database-help').textContent = !mongoReady || !cassandraReady
      ? 'Pour utiliser les deux bases, lance Docker en local ou configure des bases hébergées sur Vercel.'
      : 'MongoDB et Cassandra sont connectés. Tu peux faire ta démonstration !';
    updateSaveButton();
    await Promise.all([loadFavorites(), loadHistory(requestNumber)]);
  } catch {
    mongoReady = false;
    cassandraReady = false;
    showStatus('mongo-status', 'offline');
    showStatus('cassandra-status', 'offline');
    updateSaveButton();
  }
}

function updateSaveButton() {
  const saved = favorites.some(city => Number(city.lat).toFixed(3)===Number(currentCity.lat).toFixed(3)&&Number(city.lon).toFixed(3)===Number(currentCity.lon).toFixed(3));
  const button = byId('save-button');
  button.disabled = !mongoReady || saved;
  button.textContent = saved ? '✓ Ville déjà enregistrée' : '♡ Enregistrer cette ville';
  byId('save-hint').textContent = !mongoReady ? 'MongoDB non connecté : action indisponible' : saved ? 'Cette ville est déjà dans MongoDB.' : 'Cette action ajoute un document dans MongoDB.';
}

async function loadFavorites() {
  const root = byId('favorites-list');
  root.replaceChildren();
  if (!mongoReady) {
    root.textContent = 'MongoDB non connecté. Les favoris ne sont pas enregistrés.';
    return;
  }
  try {
    const data = await request('/api/favorites');
    favorites = data.cities;
    if (!favorites.length) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = 'Aucune ville enregistrée pour le moment.';
      root.appendChild(empty);
    }
    favorites.forEach((city) => {
      const chip = document.createElement('div');
      chip.className = 'favorite';
      const name = document.createElement('button');
      name.type='button'; name.textContent = city.name;
      name.title = 'Cliquer pour voir la météo';
      name.style.cursor = 'pointer';
      name.addEventListener('click', () => { currentCity = city; loadWeather(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', 'Retirer ' + city.name);
      remove.addEventListener('click', async () => {
        try {
          await request('/api/favorites/' + encodeURIComponent(city.cityKey), { method: 'DELETE' });
          await loadFavorites();
        } catch (error) { notice(error.message); }
      });
      chip.append(name, remove);
      root.appendChild(chip);
    });
    updateSaveButton();
  } catch (error) { root.textContent = 'Impossible de lire les favoris : ' + error.message; }
}

async function saveFavorite() {
  try {
    await request('/api/favorites', { method: 'POST', body: JSON.stringify(currentCity) });
    await loadFavorites();
  } catch (error) { notice(error.message); }
}

async function loadHistory(number) {
  const root = byId('history-list');
  root.replaceChildren();
  if (!cassandraReady) {
    root.textContent = 'Cassandra non connecté. Aucun historique disponible.';
    byId('history-count').textContent = '';
    return;
  }
  try {
    const qs = new URLSearchParams({ lat: currentCity.lat, lon: currentCity.lon });
    const data = await request('/api/history?' + qs);
    if (number !== requestNumber) return;
    const rows = data.observations.slice(0, 5);
    byId('history-count').textContent = '(' + data.observations.length + ')';
    if (!rows.length) { root.textContent = 'Actualise la météo pour ajouter une première consultation.'; return; }
    rows.forEach((entry) => {
      const row = document.createElement('div');
      row.className = 'history-row';
      const date = document.createElement('time');
      date.dateTime = entry.time;
      date.textContent = new Date(entry.time).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
      const temperature = document.createElement('strong');
      temperature.textContent = formatTemperature(entry.temperature);
      row.append(date, temperature);
      root.appendChild(row);
    });
  } catch (error) { if(number===requestNumber) root.textContent = 'Historique indisponible : ' + error.message; }
}

document.addEventListener('click', (event) => {
  if (!event.target.closest('.search-form') && !event.target.closest('#city-results')) {
    byId('city-results').hidden = true;
  }
});
byId('city-search').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') byId('city-results').hidden = true;
});
byId('search-form').addEventListener('submit', (event) => { event.preventDefault(); searchCity(byId('city-search').value); });
byId('refresh-button').addEventListener('click', loadWeather);
byId('check-button').addEventListener('click', checkDatabases);
byId('save-button').addEventListener('click', saveFavorite);
document.querySelectorAll('[data-city]').forEach((button) => button.addEventListener('click', () => {
  byId('city-results').hidden = true;
  currentCity = quickCities[button.dataset.city];
  loadWeather();
}));
function setUnit(next){
 unit=next;try{localStorage.setItem('weatherlab-unit',unit);}catch{}
 byId('unit-c').setAttribute('aria-pressed',String(unit==='C'));byId('unit-f').setAttribute('aria-pressed',String(unit==='F'));byId('degree').textContent='°'+unit;
 if(displayedWeather)renderWeather(displayedWeather);
 if(cassandraReady)void loadHistory(requestNumber);
}
byId('unit-c').addEventListener('click',()=>setUnit('C'));byId('unit-f').addEventListener('click',()=>setUnit('F'));
let theme='light';try{theme=localStorage.getItem('weatherlab-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');}catch{}
function setTheme(next){theme=next;document.documentElement.dataset.theme=theme;byId('theme-toggle').setAttribute('aria-pressed',String(theme==='dark'));try{localStorage.setItem('weatherlab-theme',theme);}catch{}}
byId('theme-toggle').addEventListener('click',()=>setTheme(theme==='dark'?'light':'dark'));
document.querySelectorAll('.sidebar .nav-link').forEach(a=>a.addEventListener('click',()=>{document.querySelectorAll('.sidebar .nav-link').forEach(x=>x.classList.toggle('selected',x===a));}));
setTheme(theme);setUnit(unit);loadWeather();checkDatabases();
