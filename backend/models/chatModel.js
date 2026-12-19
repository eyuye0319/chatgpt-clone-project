// All SQL for the chats table lives in this file.
const db = require("../config/db");

const TITLE_MAX_LENGTH = 50;

// Turn the first question into a short chat title
const makeTitle = (question) => {
  const singleLine = question.replace(/\s+/g, " ").trim();
  return singleLine.length > TITLE_MAX_LENGTH
    ? `${singleLine.slice(0, TITLE_MAX_LENGTH).trim()}…`
    : singleLine;
};

// All chats, most recently used first (for the sidebar)
const findAll = async () => {
  const [rows] = await db.query(
    "SELECT id, title, created_at, updated_at FROM chats ORDER BY updated_at DESC, id DESC"
  );
  return rows;
};

// Chats whose title or any message contains the search text (for "Search chats").
// The text is escaped so % and _ are searched literally, not used as wildcards.
const search = async (text, limit = 50) => {
  const pattern = `%${text.replace(/[\\%_]/g, "\\$&")}%`;
  const [rows] = await db.query(
    `SELECT c.id, c.title, c.created_at, c.updated_at
     FROM chats c
     WHERE c.title LIKE ?
        OR EXISTS (
          SELECT 1 FROM conversations m
          WHERE m.chat_id = c.id AND m.content LIKE ?
        )
     ORDER BY c.updated_at DESC, c.id DESC
     LIMIT ?`,
    [pattern, pattern, limit]
  );
  return rows;
};

// One chat by id, or undefined if it does not exist
const findById = async (id) => {
  const [rows] = await db.query("SELECT id, title FROM chats WHERE id = ?", [
    id,
  ]);
  return rows[0];
};

// Create a chat titled after its first question
const create = async (firstQuestion) => {
  const title = makeTitle(firstQuestion);
  const [result] = await db.query("INSERT INTO chats (title) VALUES (?)", [
    title,
  ]);
  return { id: result.insertId, title };
};

// Give a chat a new title. updated_at is kept as it was, so renaming
// does not move the chat to the top of Recents (like ChatGPT).
// Returns true if the chat existed.
const rename = async (id, title) => {
  const [result] = await db.query(
    "UPDATE chats SET title = ?, updated_at = updated_at WHERE id = ?",
    [title, id]
  );
  return result.affectedRows > 0;
};

// Delete a chat. Its messages and their files are deleted with it
// (ON DELETE CASCADE in the schema). Returns true if the chat existed.
const remove = async (id) => {
  const [result] = await db.query("DELETE FROM chats WHERE id = ?", [id]);
  return result.affectedRows > 0;
};

// Mark a chat as just used, so it moves to the top of the list
const touch = async (id) => {
  await db.query("UPDATE chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ?", [
    id,
  ]);
};

module.exports = {
  findAll,
  search,
  findById,
  create,
  rename,
  remove,
  touch,
  makeTitle,
};
