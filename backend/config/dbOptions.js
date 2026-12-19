// Database connection settings from .env, shared by the app and the setup script.

// Hosted databases (TiDB Cloud, Aiven) need an encrypted (SSL) connection.
// DB_SSL_CA: the provider's CA certificate (Aiven); TiDB Cloud doesn't need it.
function sslOptions() {
  if (process.env.DB_SSL !== "true") return undefined;
  const ca = process.env.DB_SSL_CA;
  return ca
    ? { ca: ca.replace(/\\n/g, "\n"), rejectUnauthorized: true }
    : { rejectUnauthorized: true };
}

module.exports = {
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: sslOptions(),
};
