// The official MongoDB entrypoint runs this script on the first local boot.
db.getSiblingDB('meteo_adamaoua').createUser({
  user: 'weatherlab',
  pwd: process.env.P05_MONGO_PASSWORD,
  roles: [{ role: 'readWrite', db: 'meteo_adamaoua' }],
});
