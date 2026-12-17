// Writes only to the local .env file via the launcher.
const secret = () => require('node:crypto').randomBytes(26).toString('hex');
console.log('P05_ADMIN_EMAIL=admin@p05.test');
for (const key of [
  'P05_ADMIN_PASSWORD',
  'CASSANDRA_PASSWORD',
  'P05_CQL_ROOT',
  'P05_MONGO_ROOT',
  'P05_MONGO_PASSWORD',
])
  console.log(key + '=' + secret());
