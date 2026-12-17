# API, schéma et contrôles

L’API JSON se trouve sous /api. Un POST vers /auth/login avec les champs email et password renvoie token et user. Envoyer ensuite l’en-tête Authorization avec la valeur Bearer suivie d’une espace et du jeton. POST /auth/logout invalide la session. GET /health et GET /version sont publics.

| Accès GET | Exemple après /api | Résultat |
|---|---|---|
| Q1 | /p05/q1?stationId=STA002&day=2026-12-16&source=simulated | Relevés du jour UTC |
| Q2 | /p05/q2?department=Vina | Dernier relevé de chaque station |
| Q3 | /p05/q3?stationId=STA002&month=2026-11&source=simulated | Cumuls et moyennes par source |
| Q4 | /p05/q4 | Alertes ouvertes, 1 000 au maximum |
| Q5 | /p05/q5 | Stations actives sans mesure ou silencieuses depuis 60 min |
| Q6 | /p05/q6?stationId=STA001&month=2026-12&source=simulated | Moyennes glissantes sur sept jours |
| Q7 | /p05/q7 | Alertes par département, source et statut |
| Q8 | /p05/q8?stationId=STA001 | Interventions, les plus récentes en premier |
| Proximité | /stations/near?lon=13.5833&lat=7.3167&km=2 | Rayon de 2 km, 50 stations au maximum |
| Topologie | /p05/topology | État du pilote et réplication |

Les dates fixes correspondent au jeu de référence local. Adapter la date au dernier relevé sur le site public. Avec Bash, faire une requête après lancement comme suit.

```bash
base=http://127.0.0.1:3000/api
token=$(curl -fsS -H 'Content-Type: application/json' -d '{"email":"demo@weatherlab.test","password":"WeatherLabDemo2026!"}' "$base/auth/login" | node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).token")
curl -fsS -H "Authorization: Bearer $token" "$base/p05/q8?stationId=STA001"
curl -fsS -X POST -H "Authorization: Bearer $token" "$base/auth/logout"
```

## Enregistrement

POST /stations crée une station et rend une seule fois son jeton. POST /stations/STA001/rotate-token le remplace. POST /measurements accepte le jeton de la station dans X-Station-Token pour les capteurs. Pour une saisie manuelle, utiliser une session administrateur et source=manual. Exemple de charge JSON à adapter à la station et à l’heure.

```json
{"stationId":"STA002","dateMeasured":"2026-12-16T12:00:00Z","source":"sensor","temperatureC":20.1,"humidityPct":70,"precipitationMm":18,"windSpeedKmh":15,"units":{"temperatureC":"°C","humidityPct":"%","precipitationMm":"mm","windSpeedKmh":"km/h"}}
```

Le service retourne 201 à la création, 200 pour un rejeu identique, 400 pour une entrée invalide, 401 sans authentification, 403 pour un rôle insuffisant, 409 pour un conflit déjà enregistré. Ne pas envoyer cet exemple sur STA002 à une heure simulée déjà occupée. GET /measurements et /measurements/stats utilisent stationId, from, to et source. Les dates ISO portent un fuseau. La borne supérieure est exclue.

## Administration et preuves

POST /p05/lww teste une cellule isolée, POST /p05/drought reçoit stationId et POST /alerts/scan vérifie le silence. PATCH /alerts/:id accepte {"status":"resolved"}. POST /stations/:id/maintenance reçoit type et note. GET et PATCH /settings/thresholds, GET et POST /users, PATCH /users/:id complètent les opérations. Les relevés de référence ont été exécutés avec Linux, Node 24.24.0, Cassandra 4.1.12, Java 11 et MongoDB 7.0.14. Le projet Docker utilise Node 22. Les fichiers datés sont les sorties du laboratoire natif. Les scripts Compose reproduisent l’expérience dans un réseau isolé.

| Critères | Pièces à examiner |
|---|---|
| E1–E2 | Rapport, modèle, schéma CQL et huit routes |
| E3–E5 | docker-compose.p05.yml, status-3/4, ring-3/4, fichiers de panne et tests.txt |
| E6–E8 | lib/p05-service.js, lib/p05-partitions.js, snapshot.json, volume.json, volume-4.json, indexes.json |
| E9–E12 | server.js, scripts/check-api.js, scripts/demo.sh, scripts/keys.js, db/init-mongo.js, scripts/p05-provision.js, README |

Les clés générées localement restent privées. Le serveur public doit utiliser des connexions distantes protégées et des comptes dédiés. Pour activer Cassandra à distance, fournir le schéma, CASSANDRA_CONTACT_POINTS, CASSANDRA_DATACENTER, CASSANDRA_USERNAME, CASSANDRA_PASSWORD et CASSANDRA_TLS=true, ou un bundle géré. Vérifier /api/health et la topologie authentifiée avant de conclure.
