// Creates the database named in .env (DB_NAME) and all its tables, or brings
// an existing one up to date. Safe to run again: it only adds what is missing.
// Usage: npm run db:setup
require("dotenv").config({ quiet: true });
const mysql = require("mysql2/promise");
const dbOptions = require("../config/dbOptions");
const setupSchema = require("../db/setupSchema");

async function setup() {
  const name = dbOptions.database;
  if (!/^\w+$/.test(name || "")) {
    throw new Error("DB_NAME must contain only letters, numbers and _");
  }

  // Connect without a database first, so it can be created if it's missing
  const connection = await mysql.createConnection({
    ...dbOptions,
    database: undefined,
  });

  try {
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${name}\``);
    await connection.changeUser({ database: name });
    await setupSchema(connection);
    const [tables] = await connection.query("SHOW TABLES");
    const names = tables.map((table) => Object.values(table)[0]);
    console.log(`Database ready. Tables: ${names.join(", ")}`);
  } finally {
    await connection.end();
  }
}

setup().catch((error) => {
  console.error("Database setup failed:", error.message);
  process.exit(1);
});
