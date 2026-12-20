// All SQL for the projects table lives in this file.
const db = require("../config/db");

// ownerId: the browser's X-Client-Id; a browser only sees its own projects.

// All projects, newest first, with how many chats each one has
const findAll = async (ownerId) => {
  const [rows] = await db.query(
    `SELECT p.id, p.name, p.created_at, COUNT(c.id) AS chat_count
     FROM projects p
     LEFT JOIN chats c ON c.project_id = p.id
     WHERE p.owner_id = ?
     GROUP BY p.id, p.name, p.created_at
     ORDER BY p.id DESC`,
    [ownerId]
  );
  return rows;
};

// One project by id, or undefined if it does not exist or belongs to another browser
const findById = async (id, ownerId) => {
  const [rows] = await db.query(
    "SELECT id, name, created_at FROM projects WHERE id = ? AND owner_id = ?",
    [id, ownerId]
  );
  return rows[0];
};

const create = async (ownerId, name) => {
  const [result] = await db.query(
    "INSERT INTO projects (name, owner_id) VALUES (?, ?)",
    [name, ownerId]
  );
  return { id: result.insertId, name, chat_count: 0 };
};

// Returns true if this browser's project existed
const rename = async (id, ownerId, name) => {
  const [result] = await db.query(
    "UPDATE projects SET name = ? WHERE id = ? AND owner_id = ?",
    [name, id, ownerId]
  );
  return result.affectedRows > 0;
};

// Delete a project but keep its chats: they move back to Recents.
// Both steps run in one transaction, so either both happen or neither.
// Returns true if this browser's project existed.
const remove = async (id, ownerId) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    // Only this browser's project
    const [found] = await connection.query(
      "SELECT id FROM projects WHERE id = ? AND owner_id = ? FOR UPDATE",
      [id, ownerId]
    );
    if (found.length === 0) {
      await connection.rollback();
      return false;
    }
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
