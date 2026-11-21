// All SQL for the conversations table lives in this file.
// Controllers call these functions instead of writing SQL themselves.
const db = require("../config/db");

// Get every saved message, oldest first
const findAll = async () => {
  const [rows] = await db.query(
    "SELECT id, role, content, created_at FROM conversations ORDER BY id ASC"
  );
  return rows;
};

module.exports = { findAll };
