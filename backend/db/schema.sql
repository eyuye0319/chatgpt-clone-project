-- Create the database (only if it doesn't exist yet)
CREATE DATABASE IF NOT EXISTS chatgpt_clone;

-- Switch to it
USE chatgpt_clone;

-- Create the conversations table
CREATE TABLE IF NOT EXISTS conversations (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  role       ENUM('user', 'assistant') NOT NULL,
  content    TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
