// Brings the database up to date: creates missing tables from schema.sql and
// adds columns and indexes that newer versions of the app need (see
// db/migrations/). Safe to run again and again: it only adds what is missing.
// Runs when the server starts (app.js) and in "npm run db:setup".
const fs = require("fs");
const path = require("path");

// Added after the first version of the tables (migrations 007 and 008)
const COLUMNS = [
  { table: "chats", column: "owner_id", definition: "VARCHAR(64) NULL" },
  { table: "projects", column: "owner_id", definition: "VARCHAR(64) NULL" },
  { table: "attachments", column: "access_key", definition: "VARCHAR(32) NULL" },
  { table: "chats", column: "user_id", definition: "INT NULL" },
  { table: "projects", column: "user_id", definition: "INT NULL" },
];
const INDEXES = [
  { table: "chats", name: "idx_chats_owner", column: "owner_id" },
  { table: "projects", name: "idx_projects_owner", column: "owner_id" },
  { table: "chats", name: "idx_chats_user", column: "user_id" },
  { table: "projects", name: "idx_projects_user", column: "user_id" },
];

// The CREATE TABLE statements of schema.sql, one by one. Comments are removed
// first (some contain ";"). Its CREATE DATABASE and USE lines are for local
// use and skipped: the database already exists.
const schemaStatements = () =>
  fs
    .readFileSync(path.join(__dirname, "schema.sql"), "utf8")
    .split(/\r?\n/) // Windows (\r\n) or Linux (\n) line endings
    .map((line) => line.replace(/--.*$/, ""))
    .filter((line) => !/^\s*(CREATE DATABASE|USE)\b/i.test(line))
    .join("\n")
    .split(";")
    .map((statement) => statement.trim())
    .filter(Boolean);

// db: the connection pool, or one connection
const setupSchema = async (db) => {
  for (const statement of schemaStatements()) {
    await db.query(statement);
  }

  // The names above are fixed in this file, never user input
  for (const { table, column, definition } of COLUMNS) {
    const [found] = await db.query(
      "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
      [table, column]
    );
    if (found.length === 0) {
      await db.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
      console.log(`Database: added ${table}.${column}`);
    }
  }

  for (const { table, name, column } of INDEXES) {
    const [found] = await db.query(
      "SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?",
      [table, name]
    );
    if (found.length === 0) {
      await db.query(`ALTER TABLE \`${table}\` ADD INDEX \`${name}\` (\`${column}\`)`);
    }
  }
};

module.exports = setupSchema;
