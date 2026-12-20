-- Create the database (only if it doesn't exist yet)
CREATE DATABASE IF NOT EXISTS chatgpt_clone;

-- Switch to it
USE chatgpt_clone;

-- Accounts. Only a scrypt hash of the password is saved (utils/passwords.js).
CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(50) NOT NULL,
  email         VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE INDEX idx_users_email (email)
);

-- Logins: the SHA-256 hash of each login token (the token itself is only in the browser)
CREATE TABLE IF NOT EXISTS sessions (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  token_hash CHAR(64) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  UNIQUE INDEX idx_sessions_token (token_hash),
  CONSTRAINT fk_sessions_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- "Forgot password?" links: the SHA-256 hash of each emailed token. A link
-- works once, for 30 minutes (models/passwordResetModel.js).
CREATE TABLE IF NOT EXISTS password_resets (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  token_hash CHAR(64) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  UNIQUE INDEX idx_password_resets_token (token_hash),
  CONSTRAINT fk_password_resets_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Projects: folders that group chats (sidebar "Projects")
CREATE TABLE IF NOT EXISTS projects (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  user_id    INT NULL, -- the account it belongs to; only that user sees it
  owner_id   VARCHAR(64) NULL, -- before accounts: the browser that made it
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_projects_user (user_id),
  INDEX idx_projects_owner (owner_id)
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
  user_id    INT NULL, -- the account it belongs to; only that user sees it
  owner_id   VARCHAR(64) NULL, -- before accounts: the browser that made it
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE INDEX idx_chats_share_token (share_token),
  INDEX idx_chats_user (user_id),
  INDEX idx_chats_owner (owner_id),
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
  access_key      VARCHAR(32) NULL, -- random key in the file's URL (?key=...)
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_attachments_conversation
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);
