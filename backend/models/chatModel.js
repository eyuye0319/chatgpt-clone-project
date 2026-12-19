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

// Mark a chat as just used, so it moves to the top of the list
const touch = async (id) => {
  await db.query("UPDATE chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ?", [
    id,
  ]);
};

module.exports = { findAll, findById, create, touch, makeTitle };
