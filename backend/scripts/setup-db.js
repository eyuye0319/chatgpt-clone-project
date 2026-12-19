// Creates the database named in .env (DB_NAME) and all its tables.
// Run once on a new (for example hosted) database: npm run db:setup
// Safe to run again: every table uses CREATE TABLE IF NOT EXISTS.
require("dotenv").config({ quiet: true });
const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const dbOptions = require("../config/dbOptions");

async function setup() {
  const schema = fs.readFileSync(
    path.join(__dirname, "..", "db", "schema.sql"),
    "utf8",
  );

  // schema.sql creates and switches to "chatgpt_clone" for local use.
  // Hosted databases give you a database name, so skip those two lines.
  const sql = schema
    .split("\n")
    .filter((line) => !/^\s*(CREATE DATABASE|USE)\b/i.test(line))
    .join("\n");

  const name = dbOptions.database;
  if (!/^\w+$/.test(name || "")) {
    throw new Error("DB_NAME must contain only letters, numbers and _");
  }

  // Connect without a database first, so it can be created if it's missing
  const connection = await mysql.createConnection({
    ...dbOptions,
    database: undefined,
    multipleStatements: true, // schema.sql has several statements
  });

  try {
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${name}\``);
    await connection.changeUser({ database: name });
    await connection.query(sql);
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
