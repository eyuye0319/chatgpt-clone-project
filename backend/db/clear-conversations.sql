-- Deletes ALL chats, messages and projects and resets the id counters to 1.
-- Useful before a demo, to start with an empty chat list.
-- WARNING: this cannot be undone.
--
-- Run with:  mysql -u root -p < backend/db/clear-conversations.sql

USE chatgpt_clone;

-- Deleting the chats also deletes their messages (ON DELETE CASCADE)
DELETE FROM chats;

-- Messages saved without a chat (before the chats migration)
DELETE FROM conversations;

DELETE FROM projects;

-- Start ids from 1 again
ALTER TABLE chats AUTO_INCREMENT = 1;
ALTER TABLE conversations AUTO_INCREMENT = 1;
ALTER TABLE projects AUTO_INCREMENT = 1;
