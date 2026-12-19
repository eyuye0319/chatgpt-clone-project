-- Create the database (only if it doesn't exist yet)
CREATE DATABASE IF NOT EXISTS chatgpt_clone;

-- Switch to it
USE chatgpt_clone;

-- One row per chat (shown in the sidebar "Recents" list)
CREATE TABLE IF NOT EXISTS chats (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  title      VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- One row per message; every message belongs to a chat
CREATE TABLE IF NOT EXISTS conversations (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  chat_id    INT NULL,
  role       ENUM('user', 'assistant') NOT NULL,
  content    TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_conversations_chat
    FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE
);
