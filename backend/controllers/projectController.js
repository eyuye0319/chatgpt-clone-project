const Project = require("../models/projectModel");

const MAX_NAME_LENGTH = 100; // same as the VARCHAR(100) column

// A project id from the URL ("5") → 5, or null when it is not a positive whole number
const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

// Check a project name from the request body.
// Returns { name } with extra spaces removed, or { error } for a 400 response.
const parseName = (value) => {
  if (typeof value !== "string" || value.trim() === "") {
    return { error: "Project name is required and must be text." };
  }
  const name = value.replace(/\s+/g, " ").trim();
  if (name.length > MAX_NAME_LENGTH) {
    return { error: `Project name must be ${MAX_NAME_LENGTH} characters or fewer.` };
  }
  return { name };
};

// GET /api/chat/projects
// This browser's projects (req.clientId, see middleware/clientId.js), newest first, each with its number of chats
const getProjects = async (req, res) => {
  const projects = await Project.findAll(req.clientId);

  res.status(200).json({
    success: true,
    data: { projects },
  });
};

// POST /api/chat/projects   body: { "name": "Final year project" }
const createProject = async (req, res) => {
  const { name, error } = parseName(req.body?.name);

  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  const project = await Project.create(req.clientId, name);

  res.status(201).json({
    success: true,
    data: { project },
  });
};

// PATCH /api/chat/projects/:id   body: { "name": "New name" }
const renameProject = async (req, res) => {
  const id = parseId(req.params.id);

  if (!id) {
    return res.status(400).json({
      success: false,
      message: "Project id must be a positive whole number.",
    });
  }

  const { name, error } = parseName(req.body?.name);

  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  const found = await Project.rename(id, req.clientId, name);

  if (!found) {
    return res
      .status(404)
      .json({ success: false, message: "Project not found." });
  }

  res.status(200).json({
    success: true,
    data: { project: { id, name } },
  });
};

// DELETE /api/chat/projects/:id
// Deletes the project only: its chats are kept and move back to Recents
const deleteProject = async (req, res) => {
  const id = parseId(req.params.id);

  if (!id) {
    return res.status(400).json({
      success: false,
      message: "Project id must be a positive whole number.",
    });
  }

  const found = await Project.remove(id, req.clientId);

  if (!found) {
    return res
      .status(404)
      .json({ success: false, message: "Project not found." });
  }

  res.status(200).json({
    success: true,
    message: "Project deleted. Its chats were moved back to Recents.",
  });
};

module.exports = { getProjects, createProject, renameProject, deleteProject };
