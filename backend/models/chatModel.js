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

// Every function that reads or changes chats takes userId: the logged-in
// user (see middleware/auth.js). A user only sees their own chats.

// All chats that are not archived, most recently used first (for the sidebar).
// project_id tells which project a chat is in (null = none, shown in Recents).
// app_id tells which app the chat was started with (null = a normal chat).
// share_token is set when the chat has a shared link.
const findAll = async (userId) => {
  const [rows] = await db.query(
    "SELECT id, title, project_id, app_id, share_token, created_at, updated_at FROM chats WHERE user_id = ? AND archived_at IS NULL ORDER BY updated_at DESC, id DESC",
    [userId]
  );
  return rows;
};

// Archived chats, most recently archived first (Settings → Archived chats)
const findArchived = async (userId) => {
  const [rows] = await db.query(
    "SELECT id, title, project_id, app_id, share_token, archived_at FROM chats WHERE user_id = ? AND archived_at IS NOT NULL ORDER BY archived_at DESC, id DESC",
    [userId]
  );
  return rows;
};

// Chats whose title or any message contains the search text (for "Search chats").
// The text is escaped so % and _ are searched literally, not used as wildcards.
const search = async (userId, text, limit = 50) => {
  const pattern = `%${text.replace(/[\\%_]/g, "\\$&")}%`;
  const [rows] = await db.query(
    `SELECT c.id, c.title, c.project_id, c.app_id, c.share_token, c.created_at, c.updated_at
     FROM chats c
     WHERE c.user_id = ?
       AND c.archived_at IS NULL
       AND (
         c.title LIKE ?
         OR EXISTS (
           SELECT 1 FROM conversations m
           WHERE m.chat_id = c.id AND m.content LIKE ?
         )
       )
     ORDER BY c.updated_at DESC, c.id DESC
     LIMIT ?`,
    [userId, pattern, pattern, limit]
  );
  return rows;
};

// One chat by id, or undefined if it does not exist or belongs to another user
const findById = async (id, userId) => {
  const [rows] = await db.query(
    "SELECT id, title, project_id, app_id, current_message_id, archived_at, share_token FROM chats WHERE id = ? AND user_id = ?",
    [id, userId]
  );
  return rows[0];
};

// Create a chat titled after its first question.
// projectId: put it inside a project; appId: started from an app (both optional)
const create = async (userId, firstQuestion, { projectId = null, appId = null } = {}) => {
  const title = makeTitle(firstQuestion);
  const [result] = await db.query(
    "INSERT INTO chats (title, project_id, app_id, user_id) VALUES (?, ?, ?, ?)",
    [title, projectId, appId, userId]
  );
  return { id: result.insertId, title, project_id: projectId, app_id: appId };
};

// Save a guest's chat (made before logging in) as a new chat of the user,
// all or nothing. messages: [{ role, content }], starting with a question;
// each message follows the one before it. Returns the new chat.
const importChat = async (userId, messages, appId = null) => {
  const title = makeTitle(messages[0].content);
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [chat] = await connection.query(
      "INSERT INTO chats (title, app_id, user_id) VALUES (?, ?, ?)",
      [title, appId, userId]
    );
    let parentId = null;
    for (const { role, content } of messages) {
      const [message] = await connection.query(
        "INSERT INTO conversations (role, content, chat_id, parent_id) VALUES (?, ?, ?, ?)",
        [role, content, chat.insertId, parentId]
      );
      parentId = message.insertId;
    }
    await connection.query("UPDATE chats SET current_message_id = ? WHERE id = ?", [
      parentId,
      chat.insertId,
    ]);
    await connection.commit();
    return { id: chat.insertId, title, project_id: null, app_id: appId };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

// The functions below change a chat by id only: callers first check with
// findById(id, userId) that the chat belongs to the user.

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

// Move a chat into a project, or out of it with projectId null.
// Like renaming, this does not move the chat to the top of the list.
const setProject = async (id, projectId) => {
  const [result] = await db.query(
    "UPDATE chats SET project_id = ?, updated_at = updated_at WHERE id = ?",
    [projectId, id]
  );
  return result.affectedRows > 0;
};

// Delete a chat. Its messages and their files are deleted with it
// (ON DELETE CASCADE in the schema). Returns true if this user's chat existed.
const remove = async (id, userId) => {
  const [result] = await db.query("DELETE FROM chats WHERE id = ? AND user_id = ?", [
    id,
    userId,
  ]);
  return result.affectedRows > 0;
};

// Remember which version of the chat is shown: the id of its last message.
// updated_at is kept, so switching versions does not reorder Recents.
const setCurrentMessage = async (id, messageId) => {
  await db.query(
    "UPDATE chats SET current_message_id = ?, updated_at = updated_at WHERE id = ?",
    [messageId, id]
  );
};

// Archive (hide from Recents) or unarchive a chat. updated_at is kept.
const setArchived = async (id, archived) => {
  await db.query(
    "UPDATE chats SET archived_at = IF(?, CURRENT_TIMESTAMP, NULL), updated_at = updated_at WHERE id = ?",
    [archived, id]
  );
};

// Shared link: save the random token and the last message the link shows.
// token null = stop sharing.
const setShare = async (id, token, messageId) => {
  await db.query(
    "UPDATE chats SET share_token = ?, shared_message_id = ?, updated_at = updated_at WHERE id = ?",
    [token, messageId, id]
  );
};

// The chat of a shared link, or undefined
const findByShareToken = async (token) => {
  const [rows] = await db.query(
    "SELECT id, title, shared_message_id FROM chats WHERE share_token = ?",
    [token]
  );
  return rows[0];
};

// A new message moves the chat to the top of Recents
// (a chat you continue after archiving it comes back to Recents)
const touch = async (id) => {
  await db.query(
    "UPDATE chats SET updated_at = CURRENT_TIMESTAMP, archived_at = NULL WHERE id = ?",
    [id]
  );
};

// Chats made in a browser before accounts existed (owner_id = its old
// X-Client-Id) move into the account that logs in from that browser
const claim = async (clientId, userId) => {
  await db.query(
    "UPDATE chats SET user_id = ?, updated_at = updated_at WHERE owner_id = ? AND user_id IS NULL",
    [userId, clientId]
  );
};

module.exports = {
  importChat,
  claim,
  setCurrentMessage,
  setArchived,
  setShare,
  findByShareToken,
  findArchived,
  findAll,
  search,
  findById,
  create,
  rename,
  setProject,
  remove,
  touch,
  makeTitle,
};
