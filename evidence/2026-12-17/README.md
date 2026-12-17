# Essais du 17 décembre 2026

Exécution native isolée sur une seule machine Linux. Java 11.0.25, Apache Cassandra 4.1.12, MongoDB 7.0.14 et Node 24.24.0. Les nœuds ont chacun leur processus JVM, leur adresse de boucle locale, leur stockage et 16 jetons. Les tests de panne ne représentent pas une séparation géographique. Les versions Docker des expériences utilisent les mêmes scripts Node. Le service public possède son propre diagnostic.

- seed.jsonl regroupe les accusés de réception du chargement accéléré. volume.json et volume-4.json donnent le comptage et la relecture de chaque créneau, sur trois puis quatre nœuds. Les champs gaps et incorrect doivent rester à zéro.
- Les journaux status et ring proviennent de nodetool. La mesure stable permet au quatrième nœud de publier sa charge après le transfert.
- healthy, transition, one-down et recovered mesurent des couples écriture puis lecture. Les temps comprennent le pilote et le transport local. Lors du premier essai sans majorité, system_auth a refusé une nouvelle connexion. La mesure two-down réutilise une session autorisée avec des caches RolesCache et PermissionsCache temporairement portés à 180 secondes, puis rétablis à 2 secondes. Les deux refus proviennent de requêtes CQL.
- integration.txt correspond au premier test sur trois nœuds. tests.txt inclut la variante ultérieure à deux écritures simultanées. api.json indique les codes HTTP attendus, y compris les refus d’accès. simulator.jsonl contient les deux créneaux réels observés après le chargement historique.
- indexes.json compare des lectures sur une collection temporaire de 150 profils pendant le chargement. snapshot.json synthétise les deux cas de référence. Le CSV interactif provient de la journée du 16 décembre.
- Les tests dans Chromium ont porté sur les largeurs 1 380 et 390 pixels, le profil observateur, les requêtes Q1 à Q8 sur ordinateur, l’ouverture locale de l’extrait et l’export CSV de 288 relevés.
