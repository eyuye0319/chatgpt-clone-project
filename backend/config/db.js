// Import the promise version of mysql2 ( use async/await)
const mysql = require("mysql2/promise");
const dbOptions = require("./dbOptions");

// Create a connection pool using values from .env
const pool = mysql.createPool({
  ...dbOptions,
  waitForConnections: true, // if all connections are busy, wait instead of failing
  connectionLimit: 10, // maximum 10 connections at the same time
});

// Export the pool so other files can use it
module.exports = pool;
