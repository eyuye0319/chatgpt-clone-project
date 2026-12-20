// All SQL for the projects table lives in this file.
const db = require("../config/db");

// userId: the logged-in user (see middleware/auth.js); a user only sees their own projects.

// All projects, newest first, with how many chats each one has
const findAll = async (userId) => {
  const [rows] = await db.query(
    `SELECT p.id, p.name, p.created_at, COUNT(c.id) AS chat_count
     FROM projects p
     LEFT JOIN chats c ON c.project_id = p.id
     WHERE p.user_id = ?
     GROUP BY p.id, p.name, p.created_at
     ORDER BY p.id DESC`,
    [userId]
  );
  return rows;
};

// One project by id, or undefined if it does not exist or belongs to another user
const findById = async (id, userId) => {
  const [rows] = await db.query(
    "SELECT id, name, created_at FROM projects WHERE id = ? AND user_id = ?",
    [id, userId]
  );
  return rows[0];
};

const create = async (userId, name) => {
  const [result] = await db.query(
    "INSERT INTO projects (name, user_id) VALUES (?, ?)",
    [name, userId]
  );
  return { id: result.insertId, name, chat_count: 0 };
};

// Returns true if this user's project existed
const rename = async (id, userId, name) => {
  const [result] = await db.query(
    "UPDATE projects SET name = ? WHERE id = ? AND user_id = ?",
    [name, id, userId]
  );
  return result.affectedRows > 0;
};

// Delete a project but keep its chats: they move back to Recents.
// Both steps run in one transaction, so either both happen or neither.
// Returns true if this user's project existed.
const remove = async (id, userId) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    // Only this user's project
    const [found] = await connection.query(
      "SELECT id FROM projects WHERE id = ? AND user_id = ? FOR UPDATE",
      [id, userId]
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

// Projects made in a browser before accounts existed move into the account
// that logs in from that browser (see Chat.claim)
const claim = async (clientId, userId) => {
  await db.query(
    "UPDATE projects SET user_id = ? WHERE owner_id = ? AND user_id IS NULL",
    [userId, clientId]
  );
};

module.exports = { findAll, findById, create, rename, remove, claim };
