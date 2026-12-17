# WeatherLab – Météo Adamaoua, P05

**DJEINABOU AHMADOU et EPHRAIM LIFANJO SEWA**  
Université de Ngaoundéré, IUT, GLO3, IFT533, 2026–2027.

[Site](https://weatherlab-theta.vercel.app/) · [Documents](https://weatherlab-theta.vercel.app/livrables.html) · [Données hors ligne](https://weatherlab-theta.vercel.app/explorer.html) · [Résultats](evidence/2026-12-17)

## Trois façons de tester

- **Sans installation**. Extraire tout le ZIP et ouvrir **OUVRIR.html**. Filtrer les 150 stations sur une journée de 43 200 relevés, changer la mesure, déplacer le curseur et télécharger un CSV. L'extrait de Cassandra et MongoDB est figé au 16 décembre 2026.
- **En ligne**. Cliquer sur « Se connecter » avec le compte observateur prérempli `demo@weatherlab.test` et `WeatherLabDemo2026!`. Voir [le diagnostic](https://weatherlab-theta.vercel.app/api/health). Le site public utilise MongoDB pour la démonstration quand aucun cluster distant n’est configuré. Il actualise la simulation à la demande, avec sept stations volontairement en retard de deux heures. Les nouvelles lignes de démonstration expirent après 14 jours. Les modèles météo externes sont affichés à part.
- **Laboratoire complet**. Docker Desktop en mode Linux ou Docker Engine avec Compose v2.24 ou plus récent, 8 Go de RAM disponibles conseillés, 10 Go de disque libre et Internet au premier démarrage. Les quatre nœuds tournent sur une seule machine. Les conteneurs de bases n’exposent aucun port à l’hôte.

### Démarrage

Sous Windows, double-cliquer sur **DEMARRER.cmd** pour 24 h ou **VOLUME_90_JOURS.cmd** pour les trois mois. Sur Linux, macOS ou Git Bash, exécuter les commandes suivantes depuis le dossier extrait. Pour un démarrage rapide remplacer 90 par 1.

```bash
bash scripts/demo.sh 90
```

Le lanceur génère les secrets privés dans `.env`, attend MongoDB et les trois nœuds Cassandra, applique le schéma, crée les utilisateurs, charge et relit les lignes. Il exécute les tests, mesure deux index et lance le simulateur. Conserver le même .env pour redémarrer les volumes et ne jamais l’envoyer. La première initialisation prend plusieurs minutes. Ouvrir http://localhost:3000 et garder le compte prérempli. Pour les opérations d’administration locales, les deux premières lignes de .env donnent le compte privé. Les seuils sont pédagogiques.

### Démonstration distribuée

Sur le laboratoire local à trois nœuds, les quatre commandes suivantes complètent le démarrage. Git Bash convient sous Windows. Arrêter le simulateur avant tout rechargement ou test de panne. Le quatrième nœud doit rester arrêté jusqu’au test de répartition.

```bash
docker compose -f docker-compose.p05.yml --profile simulate stop simulator
docker compose -f docker-compose.p05.yml exec -T -e P05_DISTRIBUTED_TEST=1 app npm run test:integration
bash scripts/p05-quorum-demo.sh
bash scripts/p05-cluster-demo.sh
```

Le premier script de panne arrête le nœud 3 puis le 2 et les redémarre. Il garde la session autorisée pendant l’essai en allongeant les caches locaux de droits puis rétablit 2 secondes. Le second ajoute le nœud 4. Pour reprendre le simulateur, utiliser `docker compose -f docker-compose.p05.yml --profile simulate up -d --no-deps simulator`. Pour arrêter sans perte, exécuter `docker compose -f docker-compose.p05.yml --profile scale --profile simulate down`. Conserver les volumes.

### Vérifications et dépannage

- Depuis la copie extraite, `node scripts/verify-evidence.js` vérifie les résultats archivés sans connexion aux bases. Les sorties d’une nouvelle démonstration sont placées à la racine de evidence/.
- Avec Docker en marche, `docker compose -f docker-compose.p05.yml exec -T app npm run check:api` teste la session, les huit accès, le voisinage et les refus de droits. Le script suppose que la simulation a chargé les profils P05.
- Le chargement indique sa fin UTC exclusive. Utiliser cette même borne dans `docker compose -f docker-compose.p05.yml exec -T app npm run verify:volume -- --days=90 --end=2026-12-17T00:00:00Z` si c’est la période choisie. Pour reproduire exactement le rapport, utiliser `npm run load:demo -- --days=90 --end=2026-12-17T00:00:00Z` dans le conteneur app.
- Consulter `docker compose -f docker-compose.p05.yml logs --tail 60` en cas de démarrage incomplet. Si 3000 est occupé, modifier uniquement le port de gauche dans la section app. La carte et les prévisions externes requièrent une connexion Internet.
- Installation Node seule avec bases déjà provisionnées et .env adapté. Node 22+, `npm ci`, `npm run init -- --demo` sur un laboratoire neuf puis `npm start`. L’API ne crée les tables que si CASSANDRA_INIT_SCHEMA=true. Les droits usuels du rôle p05 sont limités à SELECT et MODIFY.
- Le générateur livre des observations fictives. Les valeurs, stations et seuils ne constituent pas des conseils agricoles.

[API et essais](docs/P05-IMPLEMENTATION.md) · [Modèle](docs/modele/README.md) · [Rapport](docs/rapport/P05_Rapport.pdf) · Présentation fournie séparément · [Licence MIT](LICENSE)
