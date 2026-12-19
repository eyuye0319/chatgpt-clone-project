-- Create the database (only if it doesn't exist yet)
CREATE DATABASE IF NOT EXISTS chatgpt_clone;

-- Switch to it
USE chatgpt_clone;

-- Projects: folders that group chats (sidebar "Projects")
CREATE TABLE IF NOT EXISTS projects (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- One row per chat (shown in the sidebar "Recents" list, or inside its project)
CREATE TABLE IF NOT EXISTS chats (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  title      VARCHAR(255) NOT NULL,
  project_id INT NULL,
  app_id     VARCHAR(50) NULL, -- e.g. "sql-helper"; rules are in services/apps.js
  current_message_id INT NULL, -- last message of the version being shown
  archived_at TIMESTAMP NULL, -- archived chats are hidden from Recents
  share_token VARCHAR(32) NULL, -- random id in the shared link /share/<token>
  shared_message_id INT NULL, -- the shared link shows the chat up to here
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE INDEX idx_chats_share_token (share_token),
  -- Deleting a project keeps its chats (they leave the project)
  CONSTRAINT fk_chats_project
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
);

-- One row per message; every message belongs to a chat.
-- parent_id: the message this one follows (NULL = first question). Regenerate
-- and Edit add versions: new messages with the same parent ("< 2/3 >").
CREATE TABLE IF NOT EXISTS conversations (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  chat_id    INT NULL,
  parent_id  INT NULL,
  role       ENUM('user', 'assistant') NOT NULL,
  content    TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_conversations_parent (parent_id),
  CONSTRAINT fk_conversations_chat
    FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE
);

-- Files (images, PDFs) attached to a message
CREATE TABLE IF NOT EXISTS attachments (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,
  name            VARCHAR(255) NOT NULL,
  mime_type       VARCHAR(100) NOT NULL,
  data            LONGBLOB NOT NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_attachments_conversation
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);
