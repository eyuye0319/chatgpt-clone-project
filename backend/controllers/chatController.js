const Conversation = require("../models/conversationModel");
const Chat = require("../models/chatModel");
const Project = require("../models/projectModel");
const Attachment = require("../models/attachmentModel");
const { generateAnswer, getModelChoices } = require("../services/geminiService");
const { parseAttachments } = require("../utils/attachments");
const { findApp, listApps } = require("../services/apps");

const MAX_QUESTION_LENGTH = 10000; // protect against huge requests (room for pasted code)
const HISTORY_LIMIT = 10; // how many previous messages to send as context
const MAX_SEARCH_LENGTH = 100; // longest accepted "Search chats" text
const MAX_TITLE_LENGTH = 100; // longest chat title a user can type

// chatId arrives as text ("5") in a URL or as a number in JSON.
// Returns the number, null when it was not sent, or NaN when it is invalid.
const parseChatId = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : NaN;
};

// "model" from the header picker: "flash" (default) or "lite".
// Returns the choice id, or null when the value is not allowed.
const parseModelChoice = (value) => {
  if (value === undefined || value === null) return "flash";
  return getModelChoices().some((choice) => choice.id === value) ? value : null;
};

// Log the real reason for the developer, send a safe message to the user
const sendAiError = (res, error) => {
  console.error(
    "Gemini API error:",
    error.response?.data?.error?.message || error.message
  );
  return res.status(502).json({
    success: false,
    message: "The AI service is not available right now. Please try again.",
  });
};

// Load the most recent messages of a chat, oldest first, starting with a user message
const getRecentHistory = async (chatId) => {
  const history = await Conversation.findRecent(HISTORY_LIMIT, chatId);

  // Gemini expects the conversation to start with a user message
  while (history.length > 0 && history[0].role !== "user") {
    history.shift();
  }

  return history;
};

// GET /api/chat/chats              → all chats (for the sidebar)
// GET /api/chat/chats?search=docker → chats whose title or messages contain "docker"
// Most recently used first in both cases
const getChats = async (req, res) => {
  const { search } = req.query;

  // ?search=a&search=b arrives as an array; only plain text is accepted
  if (search !== undefined && typeof search !== "string") {
    return res.status(400).json({
      success: false,
      message: "search must be text.",
    });
  }

  const text = (search || "").trim();

  if (text.length > MAX_SEARCH_LENGTH) {
    return res.status(400).json({
      success: false,
      message: `search must be ${MAX_SEARCH_LENGTH} characters or fewer.`,
    });
  }

  const chats = text ? await Chat.search(text) : await Chat.findAll();

  res.status(200).json({
    success: true,
    data: { chats },
  });
};

// GET /api/chat/conversations?chatId=5
// Returns the messages of one chat (or all messages without chatId),
// oldest first, so the chat reads top to bottom
const getConversations = async (req, res) => {
  const chatId = parseChatId(req.query.chatId);

  if (Number.isNaN(chatId)) {
    return res
      .status(400)
      .json({ success: false, message: "chatId must be a positive number." });
  }

  if (chatId && !(await Chat.findById(chatId))) {
    return res.status(404).json({ success: false, message: "Chat not found." });
  }

  const conversations = chatId
    ? await Conversation.findByChat(chatId)
    : await Conversation.findAll();

  // Add the attached files' info (not the bytes) to each message
  const attachmentsByMessage = await Attachment.findInfoByConversationIds(
    conversations.map((message) => message.id)
  );
  for (const message of conversations) {
    message.attachments = attachmentsByMessage[message.id] || [];
  }

  res.status(200).json({
    success: true,
    data: { conversations },
  });
};

// POST /api/chat/conversations
const createConversation = async (req, res) => {
  // ---- 1. Validate the request ----
  const question = req.body?.question;

  if (question === undefined) {
    return res
      .status(400)
      .json({ success: false, message: "Question is required." });
  }

  if (typeof question !== "string") {
    return res
      .status(400)
      .json({ success: false, message: "Question must be text." });
  }

  const trimmedQuestion = question.trim();

  if (trimmedQuestion === "") {
    return res
      .status(400)
      .json({ success: false, message: "Question cannot be empty." });
  }

  if (trimmedQuestion.length > MAX_QUESTION_LENGTH) {
    return res.status(400).json({
      success: false,
      message: `Question is too long (maximum ${MAX_QUESTION_LENGTH} characters).`,
    });
  }

  // chatId is optional: without it, this question starts a new chat
  const chatId = parseChatId(req.body.chatId);

  if (Number.isNaN(chatId)) {
    return res
      .status(400)
      .json({ success: false, message: "chatId must be a positive number." });
  }

  // attachments and thinking are optional (from the "+" menu)
  const { files, error: attachmentError } = parseAttachments(
    req.body.attachments
  );

  if (attachmentError) {
    return res.status(400).json({ success: false, message: attachmentError });
  }

  const thinking = req.body.thinking ?? false;

  if (typeof thinking !== "boolean") {
    return res
      .status(400)
      .json({ success: false, message: "thinking must be true or false." });
  }

  // deepResearch (optional): write a long, structured report (sidebar "Deep research")
  const deepResearch = req.body.deepResearch ?? false;

  if (typeof deepResearch !== "boolean") {
    return res
      .status(400)
      .json({ success: false, message: "deepResearch must be true or false." });
  }

  // projectId (optional): start the new chat inside this project.
  // Only used when a new chat is created (no chatId).
  const projectId = parseChatId(req.body.projectId);

  if (Number.isNaN(projectId)) {
    return res
      .status(400)
      .json({ success: false, message: "projectId must be a positive number." });
  }

  if (projectId && !chatId && !(await Project.findById(projectId))) {
    return res
      .status(404)
      .json({ success: false, message: "Project not found." });
  }

  // appId (optional): start the new chat with an app ("Apps" page or "Codex").
  // Only ids from services/apps.js are accepted.
  const appId = req.body.appId ?? null;

  if (appId !== null && (typeof appId !== "string" || !findApp(appId))) {
    return res.status(400).json({ success: false, message: "Unknown app." });
  }

  const modelChoice = parseModelChoice(req.body.model);

  if (!modelChoice) {
    return res.status(400).json({ success: false, message: "Unknown model." });
  }

  const existingChat = chatId ? await Chat.findById(chatId) : null;

  if (chatId && !existingChat) {
    return res.status(404).json({ success: false, message: "Chat not found." });
  }

  // ---- 2. Load this chat's recent history (a new chat has none) ----
  const history = existingChat ? await getRecentHistory(existingChat.id) : [];

  // A chat keeps the app it was started with, so follow-up questions use it too
  const app = findApp(existingChat ? existingChat.app_id : appId) || null;

  // ---- 3. Ask Gemini ----
  let answer;
  try {
    answer = await generateAnswer(history, trimmedQuestion, {
      files,
      thinking,
      deepResearch,
      app,
      modelChoice,
    });
  } catch (error) {
    return sendAiError(res, error);
  }

  // ---- 4. Save both messages (only after Gemini succeeded) ----
  // A new chat is created only now, so a failed AI call leaves no empty chat
  const chat =
    existingChat ||
    (await Chat.create(trimmedQuestion, {
      projectId: projectId || null,
      appId: app ? app.id : null,
    }));

  const userConversation = await Conversation.create(
    "user",
    trimmedQuestion,
    chat.id
  );
  // Files are saved with the question; the response only carries their
  // id/name/type, the browser loads the file itself from /attachments/:id
  userConversation.attachments = await Attachment.createMany(
    userConversation.id,
    files
  );
  const assistantConversation = await Conversation.create(
    "assistant",
    answer,
    chat.id
  );

  if (existingChat) {
    await Chat.touch(chat.id); // move this chat to the top of Recents
  }

  // ---- 5. Return the chat and both saved messages ----
  res.status(201).json({
    success: true,
    data: { chat, userConversation, assistantConversation },
  });
};

// GET /api/chat/attachments/:id
// Sends the saved file itself, so <img src="..."> and PDF links work
const getAttachment = async (req, res) => {
  const id = parseChatId(req.params.id); // same rule: positive whole number

  if (!id) {
    return res
      .status(400)
      .json({ success: false, message: "Attachment id must be a positive number." });
  }

  const file = await Attachment.findById(id);

  if (!file) {
    return res
      .status(404)
      .json({ success: false, message: "Attachment not found." });
  }

  res.set({
    "Content-Type": file.mime_type,
    // "inline" = show in the browser; filename used when saving
    "Content-Disposition": `inline; filename="${encodeURIComponent(file.name)}"`,
    "X-Content-Type-Options": "nosniff", // never guess another type
    "Cache-Control": "private, max-age=86400", // files never change
  });
  res.send(file.data);
};

// Export the functions so the routes file can use them
// PATCH /api/chat/chats/:id
// body: { "title": "Docker basics" }  → rename the chat
//       { "projectId": 3 }            → move the chat into project 3
//       { "projectId": null }         → take the chat out of its project
// Both can be sent together.
const updateChat = async (req, res) => {
  const id = parseChatId(req.params.id);

  if (!id) {
    return res.status(400).json({
      success: false,
      message: "Chat id must be a positive whole number.",
    });
  }

  const body = req.body || {};
  const hasTitle = body.title !== undefined;
  const hasProject = body.projectId !== undefined;

  if (!hasTitle && !hasProject) {
    return res.status(400).json({
      success: false,
      message: "Send a title, a projectId, or both.",
    });
  }

  let cleanTitle;
  if (hasTitle) {
    if (typeof body.title !== "string" || body.title.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Title is required and must be text.",
      });
    }

    // One line, like the titles made from the first question
    cleanTitle = body.title.replace(/\s+/g, " ").trim();

    if (cleanTitle.length > MAX_TITLE_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`,
      });
    }
  }

  let projectId = null;
  if (hasProject && body.projectId !== null) {
    projectId = parseChatId(body.projectId); // same rule: positive whole number

    if (!projectId) {
      return res.status(400).json({
        success: false,
        message: "projectId must be a positive whole number or null.",
      });
    }

    if (!(await Project.findById(projectId))) {
      return res
        .status(404)
        .json({ success: false, message: "Project not found." });
    }
  }

  const chat = await Chat.findById(id);

  if (!chat) {
    return res.status(404).json({
      success: false,
      message: "Chat not found.",
    });
  }

  if (hasTitle) await Chat.rename(id, cleanTitle);
  if (hasProject) await Chat.setProject(id, projectId);

  res.status(200).json({
    success: true,
    data: {
      chat: {
        id,
        title: hasTitle ? cleanTitle : chat.title,
        project_id: hasProject ? projectId : chat.project_id,
      },
    },
  });
};

// DELETE /api/chat/chats/:id
// Deletes a chat with all its messages and files
const deleteChat = async (req, res) => {
  const id = parseChatId(req.params.id);

  if (!id) {
    return res.status(400).json({
      success: false,
      message: "Chat id must be a positive whole number.",
    });
  }

  const found = await Chat.remove(id);

  if (!found) {
    return res.status(404).json({
      success: false,
      message: "Chat not found.",
    });
  }

  res.status(200).json({
    success: true,
    message: "Chat deleted.",
  });
};

// GET /api/chat/images
// All images attached in any chat, newest first (for the "Images" gallery).
// Only file info: each image itself is loaded from /api/chat/attachments/:id
const getImages = async (req, res) => {
  const images = await Attachment.findImages();

  res.status(200).json({
    success: true,
    data: { images },
  });
};

// POST /api/chat/chats/:id/regenerate   body (optional): { "model": "lite" }
// Asks the AI again for the LAST answer of a chat and replaces it ("Regenerate").
// The same question, its files, the chat's app and the earlier history are used.
const regenerateAnswer = async (req, res) => {
  const id = parseChatId(req.params.id);

  if (!id) {
    return res.status(400).json({
      success: false,
      message: "Chat id must be a positive whole number.",
    });
  }

  const modelChoice = parseModelChoice(req.body?.model);

  if (!modelChoice) {
    return res.status(400).json({ success: false, message: "Unknown model." });
  }

  const chat = await Chat.findById(id);

  if (!chat) {
    return res.status(404).json({ success: false, message: "Chat not found." });
  }

  // The last answer, and the question just before it
  const messages = await Conversation.findByChat(id);
  const answerIndex = messages.findLastIndex((m) => m.role === "assistant");
  const questionIndex = messages.findLastIndex(
    (m, index) => m.role === "user" && index < answerIndex
  );

  if (answerIndex === -1 || questionIndex === -1) {
    return res
      .status(400)
      .json({ success: false, message: "There is no answer to regenerate." });
  }

  const question = messages[questionIndex];

  // Same context as the first time: the messages before the question
  const history = messages
    .slice(0, questionIndex)
    .slice(-HISTORY_LIMIT)
    .map(({ role, content }) => ({ role, content }));
  while (history.length > 0 && history[0].role !== "user") {
    history.shift();
  }

  const files = await Attachment.findFilesByConversationId(question.id);

  let answer;
  try {
    answer = await generateAnswer(history, question.content, {
      files,
      app: findApp(chat.app_id) || null,
      modelChoice,
    });
  } catch (error) {
    return sendAiError(res, error);
  }

  const answerId = messages[answerIndex].id;
  await Conversation.updateContent(answerId, answer);

  res.status(200).json({
    success: true,
    data: {
      assistantConversation: { id: answerId, role: "assistant", content: answer },
    },
  });
};

// GET /api/chat/models
// The models for the header picker. The model names are not secret,
// they are shown so users know which Gemini model answers.
const getModels = (req, res) => {
  res.status(200).json({
    success: true,
    data: { models: getModelChoices() },
  });
};

// GET /api/chat/apps
// The ready-made helpers for the "Apps" page (without their AI rules)
const getApps = (req, res) => {
  res.status(200).json({
    success: true,
    data: { apps: listApps() },
  });
};

module.exports = {
  deleteChat,
  getApps,
  getModels,
  regenerateAnswer,
  getImages,
  getAttachment,
  getChats,
  updateChat,
  getConversations,
  createConversation,
};
