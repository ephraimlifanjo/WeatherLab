# P05 – Adamaoua Weather

Application de supervision météorologique pour le réseau de stations de l'Adamaoua, conformément au cahier des charges P05. React, Chart.js, Leaflet, Node.js/Express et MongoDB. Les stations et mesures de démonstration ne sont pas des observations physiques.

## Démarrage local

Node.js 20+, Docker et MongoDB 7 (ou MongoDB Atlas compatible Time Series).

1. Copier .env.example vers .env.
2. Définir P05_ADMIN_EMAIL et P05_ADMIN_PASSWORD (12 caractères minimum).
3. Exécuter les commandes suivantes :

```bash
npm install
docker compose up -d mongo
docker compose ps
npm run init -- --demo
npm start
```

Attendre que MongoDB soit healthy avant init. Ouvrir http://localhost:3000. Sans --demo, init ne crée que le compte administrateur et les structures. Le mot de passe d'initialisation ne modifie pas un compte existant; le supprimer de l'environnement après l'opération.

## MongoDB Atlas et Vercel

Créer un cluster MongoDB, un utilisateur de base de données et configurer les accès réseau autorisés. Placer MONGODB_URI dans .env sur le poste de confiance et dans les variables d'environnement serveur du projet Vercel. Utiliser le même URI pour npm run init -- --demo. Ne jamais versionner les secrets. Configurer la base meteo_adamaoua et vérifier le mode Time Series. Vercel doit construire les assets via npm run build. Après redéploiement vérifier /api/health, puis la connexion et les opérations depuis le navigateur. Aucune connexion cloud n'est présumée.

## Écrans et acteurs

- Tableau de bord : stations, dernières observations, alertes.
- Stations : création, modification, désactivation, jeton, saisie et simulation.
- Historique : période, station, source, paramètre, tableaux et agrégations.
- Carte : Leaflet, GeoJSON, recherche de proximité 2dsphere.
- Alertes : seuils de démonstration, résolution et contrôle des stations silencieuses.
- Comptes : rôles administrateur/observateur et activation.
- Station externe : POST /api/measurements avec x-station-token et les six paramètres, unités, horodatage ISO et source. Pas de droits administratifs.

MongoDB est la seule base active du projet P05. Les anciens fichiers Cassandra et Open-Meteo sont conservés pour historique, sans rôle dans le nouveau serveur.

## Tests

npm test : tests unitaires, intégration ignorée par défaut.
P05_TEST_INTEGRATION=1 npm run test:integration : test avec MongoDB réel et base jetable isolée. Fournir MONGODB_URI d'une instance de test permettant de créer/supprimer la base temporaire. Ne jamais utiliser des identifiants de production pour cet exercice.
P05_TEST_INTEGRATION=1 npm run benchmark : volumes de 100, 1 000 et 10 000 observations dans une base jetable; mesures réelles de durée, aucun chiffre préfabriqué.

Voir docs/P05-IMPLEMENTATION.md pour les limitations, règles et traçabilité. Aucun seuil officiel, aucune station physique vérifiée, aucune politique de sauvegarde/retention validée. Les alertes de silence sont déclenchées par un administrateur; une planification serveur est à configurer si nécessaire.

Deployment 2.0.1: explicit static output public, catch-all Node API, build asset validation. /api/version confirms backend version independently of MongoDB. /meteo.html redirects to P05.
