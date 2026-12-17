# Du relevé à la consultation

Le schéma [CQL](../../db/schema-p05.cql) conserve les observations et leur projection courante. Les [index MongoDB](../../lib/p05-db.js) complètent le modèle. La clé logique commune est stations._id = station_id. Il n’existe aucune clé étrangère entre les moteurs.

```mermaid
flowchart TB
  A[Capteur authentifié] --> B[Service d’ingestion]
  S[Simulateur] --> B
  B --> C[(Cassandra par station et mois)]
  B --> L[(Cassandra dernier relevé)]
  B --> M[(MongoDB stations et alertes)]
  M --> R[API Express]
  C --> R
  L --> R
  R --> D[Tableau de bord]
```

| Objet | Clé et organisation | Lecture dominante |
|---|---|---|
| measurements_by_station_month | ((station_id, month), measured_at DESC) | Jour, mois, fenêtre glissante |
| latest_by_station | station_id, horodatage CQL en µs | Dernier état et silence |
| lww_demo | UUID textuel réservé à un essai | WRITETIME(value) |
| stations | _id, département, statut, coordonnées GeoJSON, capteurs et maintenance embarqués | Fiche, proximité, historique |
| alerts | _id, stationId, type, statut et date | Alertes ouvertes, agrégation |
| users, sessions, login_limits | courriel unique, jeton haché et expiration | Sessions et rôles |
| settings | _id et valeurs | Seuils |
| demo_measurements | station et instant uniques | Démonstration publique MongoDB seulement |

La règle d’unicité d’une alerte ouverte porte sur (stationId, type) pour status=active. Un incident résolu reste consultable. L’historique de maintenance devra passer dans une collection séparée s’il croît au-delà du prototype. Le flux écrit les deux projections CQL puis met à jour MongoDB. Rejouer le même relevé corrige une projection manquante, sans transaction distribuée. Deux contenus divergents déjà présents au même instant déclenchent HTTP 409. Les conflits simultanés sur une nouvelle clé restent soumis à la résolution de Cassandra.
