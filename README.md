# P05 – Météo Adamaoua | Cassandra + MongoDB

Projet TP-BDNS, IUT Litech 2026–2027, groupe 5. Exigences finales de l'enseignant : 150 stations, mesures toutes les 5 minutes, 3 mois, Q1–Q5, cluster à trois nœuds puis quatre, hachage cohérent, quorum et LWW. Les données sont simulées, pas des observations physiques.

## Démarrage local (Windows Docker Desktop / Linux)
Node 20+ dans le conteneur. Copier .env.example vers .env et renseigner P05_ADMIN_EMAIL et P05_ADMIN_PASSWORD (12 caractères min.). Ne jamais publier .env.
```sh
docker compose -f docker-compose.p05.yml up -d --build --wait mongo cassandra1 cassandra2 cassandra3 app
docker compose -f docker-compose.p05.yml exec app npm run init -- --demo
docker compose -f docker-compose.p05.yml exec app npm run seed:volume -- --confirm-simulated --days=1
```
Ouvrir http://localhost:3000. Pour des mesures périodiques en temps réel :
```sh
docker compose -f docker-compose.p05.yml --profile simulate up -d simulator
```
Le simulateur produit une mesure par station active simulée à chaque créneau de cinq minutes et effectue les contrôles périodiques de silence/sécheresse. Les intervalles manqués ne sont pas inventés. Le générateur historique et le simulateur sont à séquencer pour éviter les écritures concurrentes.

## Volume demandé
Utiliser un même horodatage de fin UTC, aligné sur cinq minutes, passé et fixe. Exemple à adapter à la date de démo :
```sh
docker compose -f docker-compose.p05.yml exec app npm run seed:volume -- --confirm-simulated --days=90 --end=2026-11-29T00:00:00Z
docker compose -f docker-compose.p05.yml exec app npm run verify:volume -- --days=90 --end=2026-11-29T00:00:00Z
```
Attendu : 3 888 000 lignes uniques (150 × 90 × 288), hors autres périodes. Le second script compte les lignes Cassandra réelles dans l'intervalle. Ne pas présenter l'attendu comme un résultat mesuré.

## Soutenance
1. Tableau de bord : sélectionner station et mois. Onglet Labo P05 : Q1–Q5, moyennes glissantes, alertes par département, topologie, USING TIMESTAMP.
2. Tests : npm test ; test réel sur lab isolé : docker compose -f docker-compose.p05.yml exec -e P05_DISTRIBUTED_TEST=1 app npm run test:integration (avant les écritures historiques, trois nœuds).
3. Depuis Bash/Git Bash, avec les trois nœuds opérationnels : bash scripts/p05-quorum-demo.sh. Ce test arrête temporairement deux nœuds du **lab local**, puis les redémarre. Attendre trois UN avant l'étape suivante.
4. bash scripts/p05-cluster-demo.sh. Observe et capture nodetool status et ring avant/après ajout du quatrième. RF reste 3. Preuves dans evidence/.
5. LWW : lancer l'expérience dans Labo P05 ; utiliser les valeurs et timestamps retournés par la vraie base.
6. Workflow GitHub manuel « P05 distributed lab (real Cassandra) » pour lancer les tests réels et récupérer les preuves, volume complet optionnel. Aucun résultat non exécuté n'est annoncé.

## Déploiement public
MongoDB Atlas : projet WeatherLab P05, base meteo_adamaoua, 150 profils de démonstration. Cassandra doit être accessible par un endpoint réel sécurisé depuis le serveur (Vercel ne peut pas héberger un cluster Cassandra persistant). Configurer MONGODB_URI, CASSANDRA_CONTACT_POINTS, CASSANDRA_DATACENTER, CASSANDRA_KEYSPACE, auth/TLS si nécessaire, ou Secure Connect Bundle; initialiser le schéma via CASSANDRA_INIT_SCHEMA=true uniquement pour un environnement où la création est autorisée. Vérifier /api/health pour les DEUX bases. Pour une preuve physique de trois puis quatre nœuds, utiliser Docker ou de vraies VM plutôt qu'un service géré masquant la topologie. Le worker périodique doit fonctionner sur une machine persistante. Un déploiement frontend réussi ne prouve pas une connexion DB.

Détails : docs/P05-IMPLEMENTATION.md. Le code précédent MongoDB-only est remplacé par le modèle polyglotte. 

## Livrables
Les documents PDF et PowerPoint sont générés par `npm run build:livrables` dans `public/livrables/`, à partir du générateur reproductible `scripts/p05-deliverables.js`. La page `/livrables.html` permet leur téléchargement sans authentification ni connexion aux bases. Preuves du premier laboratoire réel : https://github.com/ephraimlifanjo/WeatherLab/actions/runs/46229697641. Le workflow intégral de volume a été lancé séparément.

### Démonstration web sur Vercel
En l’absence de configuration Cassandra distante, le serveur web utilise MongoDB Atlas pour les mesures dans la collection `demo_measurements`. Il initialise les dernières mesures des 150 stations simulées et jusqu’à sept jours d’historique à pas de cinq minutes à la première consultation d’une station. Ces observations sont explicitement simulées. Les requêtes et l'expérience de résolution par horodatage utilisent alors MongoDB, et `/api/health` indique `measurementMode: mongodb` et Cassandra indisponible. Cette démonstration ne constitue ni un test Cassandra ni une preuve du volume de trois mois. Les expériences Cassandra authentiques restent disponibles avec Docker et les scripts décrits ci-dessus.

### Météo externe
L’onglet Météo réelle utilise les API Open-Meteo Forecast et Historical Weather, avec MET Norway Locationforecast comme secours pour le point sélectionné. Le serveur sauvegarde les estimations courantes et historiques dans `weather_api_records` et les prévisions dans `weather_api_latest` (cache 30 minutes au minimum). Les archives de 90 jours sont importées à la demande, à résolution horaire; elles ne constituent pas des mesures physiques à 5 minutes. Les 150 profils P05 restent des emplacements de démonstration. Les données météo externes et les mesures de simulation sont séparées; les sources et dates sont affichées. Attribution : Open-Meteo CC BY 4.0 et MET Norway.
