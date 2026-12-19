-- Migration 001: support multiple chats
-- Adds a `chats` table and links every message to a chat.
-- Existing messages are kept and moved into one chat called "Earlier conversation".
--
-- Run once with:  mysql -u root -p < backend/db/migrations/001_add_chats.sql

USE chatgpt_clone;

-- 1. One row per chat (what the sidebar "Recents" list shows)
CREATE TABLE IF NOT EXISTS chats (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  title      VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Every message belongs to a chat.
--    ON DELETE CASCADE: deleting a chat also deletes its messages.
ALTER TABLE conversations
  ADD COLUMN chat_id INT NULL AFTER id,
  ADD CONSTRAINT fk_conversations_chat
    FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE;

-- 3. Move messages saved before this migration into one chat
INSERT INTO chats (title)
SELECT 'Earlier conversation'
FROM DUAL
WHERE EXISTS (SELECT 1 FROM conversations WHERE chat_id IS NULL);

-- LAST_INSERT_ID() is the id of the chat created just above
SET @earlier_chat_id = LAST_INSERT_ID();

UPDATE conversations
SET chat_id = @earlier_chat_id
WHERE chat_id IS NULL;
