-- Migration 003: projects (folders that group chats, like ChatGPT "Projects")
-- Run once with:  mysql -u root -p < backend/db/migrations/003_add_projects.sql
-- Nothing is deleted: existing chats simply have no project.

USE chatgpt_clone;

CREATE TABLE IF NOT EXISTS projects (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Which project a chat belongs to (NULL = not in a project, shown in Recents).
-- Deleting a project keeps its chats: they get project_id NULL again.
ALTER TABLE chats
  ADD COLUMN project_id INT NULL,
  ADD CONSTRAINT fk_chats_project
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL;
