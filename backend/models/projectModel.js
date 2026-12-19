// All SQL for the projects table lives in this file.
const db = require("../config/db");

// All projects, newest first, with how many chats each one has
const findAll = async () => {
  const [rows] = await db.query(
    `SELECT p.id, p.name, p.created_at, COUNT(c.id) AS chat_count
     FROM projects p
     LEFT JOIN chats c ON c.project_id = p.id
     GROUP BY p.id
     ORDER BY p.id DESC`
  );
  return rows;
};

// One project by id, or undefined if it does not exist
const findById = async (id) => {
  const [rows] = await db.query(
    "SELECT id, name, created_at FROM projects WHERE id = ?",
    [id]
  );
  return rows[0];
};

const create = async (name) => {
  const [result] = await db.query("INSERT INTO projects (name) VALUES (?)", [
    name,
  ]);
  return { id: result.insertId, name, chat_count: 0 };
};

// Returns true if the project existed
const rename = async (id, name) => {
  const [result] = await db.query("UPDATE projects SET name = ? WHERE id = ?", [
    name,
    id,
  ]);
  return result.affectedRows > 0;
};

// Delete a project but keep its chats: they move back to Recents.
// Both steps run in one transaction, so either both happen or neither.
// Returns true if the project existed.
const remove = async (id) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    // updated_at = updated_at: the chats keep their place in Recents
    await connection.query(
      "UPDATE chats SET project_id = NULL, updated_at = updated_at WHERE project_id = ?",
      [id]
    );
    const [result] = await connection.query(
      "DELETE FROM projects WHERE id = ?",
      [id]
    );
    await connection.commit();
    return result.affectedRows > 0;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release(); // give the connection back to the pool
  }
};

module.exports = { findAll, findById, create, rename, remove };
