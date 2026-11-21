-- Deletes ALL saved messages and resets the id counter to 1.
-- Useful before a demo, to start with an empty chat.
-- WARNING: this cannot be undone.
--
-- Run with:  mysql -u root -p < backend/db/clear-conversations.sql

USE chatgpt_clone;

TRUNCATE TABLE conversations;
