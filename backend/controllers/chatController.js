const crypto = require("crypto");
const Conversation = require("../models/conversationModel");
const Chat = require("../models/chatModel");
const Project = require("../models/projectModel");
const Attachment = require("../models/attachmentModel");
const {
  generateAnswer,
  streamAnswer,
  getModelChoices,
} = require("../services/geminiService");
const { parseAttachments } = require("../utils/attachments");
const { findApp, listApps } = require("../services/apps");
const {
  getPath,
  addVersionInfo,
  findLastInBranch,
} = require("../utils/messageTree");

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

// Context for Gemini: the last messages of the chat's shown version, up to
// and including lastId (the message the new one follows), oldest first.
// messages: all messages of the chat (see utils/messageTree.js)
const getHistory = (messages, lastId) => {
  if (!lastId) return []; // the chat's first question has no history

  const history = getPath(messages, lastId)
    .slice(-HISTORY_LIMIT)
    .map(({ role, content }) => ({ role, content }));

  // Gemini expects the conversation to start with a user message
  while (history.length > 0 && history[0].role !== "user") {
    history.shift();
  }

  return history;
};

// The messages a chat shows: the version that ends at lastId, with each
// message's files and, where there are several versions, "< 2/3 >" info
const loadChatMessages = async (chatId, lastId) => {
  const all = await Conversation.findByChat(chatId);
  const shown = addVersionInfo(getPath(all, lastId), all);

  // Add the attached files' info (not the bytes) to each message
  const attachmentsByMessage = await Attachment.findInfoByConversationIds(
    shown.map((message) => message.id)
  );
  return shown.map((message) => ({
    ...message,
    attachments: attachmentsByMessage[message.id] || [],
  }));
};

// Every handler below works only with the chats and projects of the
// logged-in user (req.userId; see middleware/auth.js). Another user's chat
// is answered with 404, as if it did not exist.

// GET /api/chat/chats              → all chats that are not archived (sidebar)
// GET /api/chat/chats?archived=true → the archived chats
// GET /api/chat/chats?search=docker → chats whose title or messages contain "docker"
// Most recently used first in both cases
const getChats = async (req, res) => {
  const { search, archived } = req.query;

  // ?archived=true → the archived chats (Settings → Archived chats)
  if (archived !== undefined && archived !== "true" && archived !== "false") {
    return res.status(400).json({
      success: false,
      message: "archived must be true or false.",
    });
  }
  if (archived === "true") {
    return res.status(200).json({
      success: true,
      data: { chats: await Chat.findArchived(req.userId) },
    });
  }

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

  const chats = text
    ? await Chat.search(req.userId, text)
    : await Chat.findAll(req.userId);

  res.status(200).json({
    success: true,
    data: { chats },
  });
};

// GET /api/chat/conversations?chatId=5
// Returns the messages of one chat (or, without chatId, all messages of this user's chats),
// oldest first, so the chat reads top to bottom
const getConversations = async (req, res) => {
  const chatId = parseChatId(req.query.chatId);

  if (Number.isNaN(chatId)) {
    return res
      .status(400)
      .json({ success: false, message: "chatId must be a positive number." });
  }

  if (chatId) {
    const chat = await Chat.findById(chatId, req.userId);
    if (!chat) {
      return res.status(404).json({ success: false, message: "Chat not found." });
    }

    // Only the version of the chat that is shown (not every regenerated answer)
    return res.status(200).json({
      success: true,
      data: { conversations: await loadChatMessages(chat.id, chat.current_message_id) },
    });
  }

  const conversations = await Conversation.findAll(req.userId);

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

// Checks a question request (used by both POST /conversations endpoints).
// The checks shared by saved chats and guest chats: the question, files,
// Thinking, Deep research, app and model. Returns { error } or { values }.
const parseQuestionOptions = (body) => {
  const fail = (status, message) => ({ error: { status, message } });

  const question = body.question;
  if (question === undefined) return fail(400, "Question is required.");
  if (typeof question !== "string") return fail(400, "Question must be text.");

  const trimmedQuestion = question.trim();
  if (trimmedQuestion === "") return fail(400, "Question cannot be empty.");
  if (trimmedQuestion.length > MAX_QUESTION_LENGTH) {
    return fail(
      400,
      `Question is too long (maximum ${MAX_QUESTION_LENGTH} characters).`
    );
  }

  // attachments and thinking are optional (from the "+" menu)
  const { files, error: attachmentError } = parseAttachments(body.attachments);
  if (attachmentError) return fail(400, attachmentError);

  const thinking = body.thinking ?? false;
  if (typeof thinking !== "boolean") {
    return fail(400, "thinking must be true or false.");
  }

  // deepResearch (optional): write a long, structured report (sidebar "Deep research")
  const deepResearch = body.deepResearch ?? false;
  if (typeof deepResearch !== "boolean") {
    return fail(400, "deepResearch must be true or false.");
  }

  // appId (optional): start the new chat with an app ("Apps" page or "Codex").
  // Only ids from services/apps.js are accepted.
  const appId = body.appId ?? null;
  if (appId !== null && (typeof appId !== "string" || !findApp(appId))) {
    return fail(400, "Unknown app.");
  }

  const modelChoice = parseModelChoice(body.model);
  if (!modelChoice) return fail(400, "Unknown model.");

  return {
    values: { question: trimmedQuestion, files, thinking, deepResearch, appId, modelChoice },
  };
};

// userId: the logged-in user; they can only continue their own chats.
// Returns { error: { status, message } } for a bad request, otherwise
// { values } with everything needed to ask the AI and save the result.
const parseQuestionRequest = async (body = {}, userId) => {
  const fail = (status, message) => ({ error: { status, message } });

  const { error: optionsError, values: options } = parseQuestionOptions(body);
  if (optionsError) return { error: optionsError };
  const { question: trimmedQuestion, thinking, deepResearch, appId, modelChoice } = options;
  let { files } = options;

  // chatId is optional: without it, this question starts a new chat
  const chatId = parseChatId(body.chatId);
  if (Number.isNaN(chatId)) return fail(400, "chatId must be a positive number.");

  // projectId (optional): start the new chat inside this project.
  // Only used when a new chat is created (no chatId).
  const projectId = parseChatId(body.projectId);
  if (Number.isNaN(projectId)) return fail(400, "projectId must be a positive number.");
  if (projectId && !chatId && !(await Project.findById(projectId, userId))) {
    return fail(404, "Project not found.");
  }

  const existingChat = chatId ? await Chat.findById(chatId, userId) : null;
  if (chatId && !existingChat) return fail(404, "Chat not found.");

  // All messages of the chat (a new chat has none)
  const messages = existingChat ? await Conversation.findByChat(existingChat.id) : [];

  // The new question follows the last message of the version being shown
  let parentId = existingChat
    ? getPath(messages, existingChat.current_message_id).at(-1)?.id ?? null
    : null;

  // editMessageId (optional): "Edit" on a question already sent. The new
  // question becomes another version of it: it follows the same message, and
  // the old question stays available with "< 1/2 >".
  const editMessageId = parseChatId(body.editMessageId);
  if (Number.isNaN(editMessageId)) {
    return fail(400, "editMessageId must be a positive number.");
  }
  if (editMessageId) {
    if (!existingChat) return fail(400, "editMessageId needs a chatId.");
    const edited = messages.find((message) => message.id === editMessageId);
    if (!edited || edited.role !== "user") return fail(404, "Message not found.");

    parentId = edited.parent_id;
    // The edited question keeps its files unless new ones are sent
    if (files.length === 0) {
      files = await Attachment.findFilesByConversationId(editMessageId);
    }
  }

  // History for Gemini: the shown version up to the message the question
  // follows (for an edit: only what came before the edited question)
  const history = getHistory(messages, parentId);

  // A chat keeps the app it was started with, so follow-up questions use it too
  const app = findApp(existingChat ? existingChat.app_id : appId) || null;

  return {
    values: {
      userId,
      question: trimmedQuestion,
      existingChat,
      history,
      files,
      projectId: projectId || null,
      editMessageId,
      parentId,
      // shown again if the AI fails (the new question is then removed)
      previousMessageId: existingChat ? existingChat.current_message_id : null,
      aiOptions: { files, thinking, deepResearch, app, modelChoice },
    },
  };
};

// Save the question (with its files) in an existing chat, or in a new chat
// titled after it. Returns { chat, userConversation }.
const saveQuestion = async ({
  userId,
  question,
  existingChat,
  files,
  projectId,
  parentId,
  aiOptions,
}) => {
  const chat =
    existingChat ||
    (await Chat.create(userId, question, {
      projectId,
      appId: aiOptions.app ? aiOptions.app.id : null,
    }));

  const userConversation = await Conversation.create(
    "user",
    question,
    chat.id,
    parentId
  );
  await Chat.setCurrentMessage(chat.id, userConversation.id);
  // Files are saved with the question; responses only carry their
  // id/name/type, the browser loads the file itself from /attachments/:id
  userConversation.attachments = await Attachment.createMany(
    userConversation.id,
    files
  );

  if (existingChat) {
    await Chat.touch(chat.id); // move this chat to the top of Recents
  }

  return { chat, userConversation };
};

// Save an answer after its question; the chat now shows this answer
const saveAnswer = async (chatId, questionId, content) => {
  const answer = await Conversation.create("assistant", content, chatId, questionId);
  await Chat.setCurrentMessage(chatId, answer.id);
  return answer;
};

// POST /api/chat/conversations
// Asks the AI and returns the whole answer at once.
const createConversation = async (req, res) => {
  // ---- 1. Validate the request ----
  const { error, values } = await parseQuestionRequest(req.body, req.userId);

  if (error) {
    return res.status(error.status).json({ success: false, message: error.message });
  }

  // ---- 2. Ask Gemini (with this chat's recent history) ----
  let answer;
  try {
    answer = await generateAnswer(values.history, values.question, values.aiOptions);
  } catch (aiError) {
    return sendAiError(res, aiError);
  }

  // ---- 3. Save both messages (only after Gemini succeeded) ----
  // A new chat is created only now, so a failed AI call leaves no empty chat
  const { chat, userConversation } = await saveQuestion(values);
  const assistantConversation = await saveAnswer(chat.id, userConversation.id, answer);

  // ---- 4. Return the chat and both saved messages ----
  res.status(201).json({
    success: true,
    data: { chat, userConversation, assistantConversation },
  });
};

// POST /api/chat/conversations/stream   (same body as POST /conversations)
// The answer is sent while Gemini writes it, so it appears word by word.
// The response is NDJSON: one JSON object per line.
//   { "type": "start", "chat": {...}, "userConversation": {...} }
//   { "type": "text", "text": "piece of the answer" }   (many times)
//   { "type": "done", "assistantConversation": {...} }
//   { "type": "error", "message": "..." }               (instead of "done")
// If the user presses Stop (the browser closes the request), the part that
// was already written is saved, like ChatGPT does.
const STOPPED_NOTE = "*Stopped before an answer was written.*";

const createConversationStream = async (req, res) => {
  // ---- 1. Validate: bad requests get a normal JSON error, not a stream ----
  const { error, values } = await parseQuestionRequest(req.body, req.userId);

  if (error) {
    return res.status(error.status).json({ success: false, message: error.message });
  }

  // ---- 2. Save the question first, so the browser knows the chat at once ----
  const { chat, userConversation } = await saveQuestion(values);

  res.status(200).set({
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
  });
  const send = (event) => res.write(`${JSON.stringify(event)}\n`);
  send({ type: "start", chat, userConversation });

  // Stop: the browser closed the request before the answer was finished
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableFinished) controller.abort();
  });

  // ---- 3. Stream Gemini's answer to the browser ----
  let written = "";
  try {
    const answer = await streamAnswer(values.history, values.question, {
      ...values.aiOptions,
      signal: controller.signal,
      onText: (text) => {
        written += text;
        send({ type: "text", text });
      },
    });

    const assistantConversation = await saveAnswer(chat.id, userConversation.id, answer);

    // After an edit the questions now have versions: send the chat again
    // with its "< 2/2 >" info
    const done = { type: "done", assistantConversation };
    if (values.editMessageId) {
      done.conversations = await loadChatMessages(chat.id, assistantConversation.id);
    }
    send(done);
    res.end();
  } catch (aiError) {
    if (controller.signal.aborted) {
      // Stopped by the user: keep what was written (or a short note)
      await saveAnswer(chat.id, userConversation.id, written.trim() || STOPPED_NOTE);
      return;
    }

    // The AI failed: undo the save, so a failed question leaves no trace
    console.error(
      "Gemini API error:",
      aiError.response?.data?.error?.message || aiError.message
    );
    if (values.existingChat) {
      await Conversation.remove(userConversation.id); // its files go with it
      // show the version that was shown before
      await Chat.setCurrentMessage(chat.id, values.previousMessageId);
    } else {
      await Chat.remove(chat.id, values.userId); // the new chat, with its message
    }
    send({
      type: "error",
      message: "The AI service is not available right now. Please try again.",
      chatRemoved: !values.existingChat,
    });
    res.end();
  }
};

// POST /api/chat/guest/stream   (no login)
// Chat without an account, like ChatGPT when logged out: the answer streams
// like /conversations/stream, but NOTHING is saved. The browser keeps the
// chat and sends its earlier messages as "history", so follow-up questions
// still have context. Body: the same as /conversations/stream (no chatId,
// projectId or editMessageId) plus history: [{ role, content }].
const GUEST_HISTORY_MAX_MESSAGES = 40;
const GUEST_HISTORY_MAX_LENGTH = 50000; // one message (reports can be long)

// Returns { history } (the last HISTORY_LIMIT messages) or { error }
const parseGuestHistory = (value) => {
  if (value === undefined) return { history: [] };
  if (!Array.isArray(value) || value.length > GUEST_HISTORY_MAX_MESSAGES) {
    return { error: `history must be a list of up to ${GUEST_HISTORY_MAX_MESSAGES} messages.` };
  }
  const valid = value.every(
    (message) =>
      message &&
      (message.role === "user" || message.role === "assistant") &&
      typeof message.content === "string" &&
      message.content.length <= GUEST_HISTORY_MAX_LENGTH
  );
  if (!valid) {
    return { error: "Each history message needs a role (user or assistant) and its text." };
  }

  const history = value
    .slice(-HISTORY_LIMIT)
    .map(({ role, content }) => ({ role, content }));
  // Gemini expects the conversation to start with a user message
  while (history.length > 0 && history[0].role !== "user") history.shift();
  return { history };
};

// POST /api/chat/chats/import   body: { "messages": [{ role, content }], "appId" }
// After logging in, the chat made as a guest is saved as a new chat (its
// files are not: a guest's files only stay in the browser).
const importGuestChat = async (req, res) => {
  const body = req.body || {};
  const { messages } = body;
  const valid =
    Array.isArray(messages) &&
    messages.length > 0 &&
    messages.length <= GUEST_HISTORY_MAX_MESSAGES &&
    messages.every(
      (message) =>
        message &&
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string" &&
        message.content.trim() !== "" &&
        message.content.length <= GUEST_HISTORY_MAX_LENGTH
    ) &&
    messages[0].role === "user";
  if (!valid) {
    return res.status(400).json({
      success: false,
      message: `messages must be 1 to ${GUEST_HISTORY_MAX_MESSAGES} messages ({ role, content }), starting with a question.`,
    });
  }

  const appId = body.appId ?? null;
  if (appId !== null && (typeof appId !== "string" || !findApp(appId))) {
    return res.status(400).json({ success: false, message: "Unknown app." });
  }

  const chat = await Chat.importChat(
    req.userId,
    messages.map(({ role, content }) => ({ role, content })),
    appId
  );
  res.status(201).json({ success: true, data: { chat } });
};

const createGuestStream = async (req, res) => {
  const body = req.body || {};
  const { error, values } = parseQuestionOptions(body);
  if (error) {
    return res.status(error.status).json({ success: false, message: error.message });
  }
  const { history, error: historyError } = parseGuestHistory(body.history);
  if (historyError) {
    return res.status(400).json({ success: false, message: historyError });
  }

  res.status(200).set({
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
  });
  const send = (event) => res.write(`${JSON.stringify(event)}\n`);
  send({ type: "start" });

  // Stop: the browser closed the request (nothing to save for a guest)
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableFinished) controller.abort();
  });

  try {
    const answer = await streamAnswer(history, values.question, {
      files: values.files,
      thinking: values.thinking,
      deepResearch: values.deepResearch,
      app: findApp(values.appId) || null,
      modelChoice: values.modelChoice,
      signal: controller.signal,
      onText: (text) => send({ type: "text", text }),
    });
    send({ type: "done", assistantConversation: { role: "assistant", content: answer } });
    res.end();
  } catch (aiError) {
    if (controller.signal.aborted) return;
    console.error(
      "Gemini API error:",
      aiError.response?.data?.error?.message || aiError.message
    );
    send({
      type: "error",
      message: "The AI service is not available right now. Please try again.",
    });
    res.end();
  }
};

// GET /api/chat/attachments/:id?key=...
// Sends the saved file itself, so <img src="..."> and PDF links work.
// No login token here (an <img> cannot send it): the file's random key in the
// URL is the permission. Messages and shared links include each file's key.
const ATTACHMENT_KEY_PATTERN = /^[A-Za-z0-9_-]{22}$/;

const getAttachment = async (req, res) => {
  const id = parseChatId(req.params.id); // same rule: positive whole number

  if (!id) {
    return res
      .status(400)
      .json({ success: false, message: "Attachment id must be a positive number." });
  }

  const { key } = req.query;
  const file =
    typeof key === "string" && ATTACHMENT_KEY_PATTERN.test(key)
      ? await Attachment.findByIdAndKey(id, key)
      : undefined;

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
  const hasArchived = body.archived !== undefined;

  if (!hasTitle && !hasProject && !hasArchived) {
    return res.status(400).json({
      success: false,
      message: "Send a title, a projectId and/or archived.",
    });
  }

  if (hasArchived && typeof body.archived !== "boolean") {
    return res.status(400).json({
      success: false,
      message: "archived must be true or false.",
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

    if (!(await Project.findById(projectId, req.userId))) {
      return res
        .status(404)
        .json({ success: false, message: "Project not found." });
    }
  }

  const chat = await Chat.findById(id, req.userId);

  if (!chat) {
    return res.status(404).json({
      success: false,
      message: "Chat not found.",
    });
  }

  if (hasTitle) await Chat.rename(id, cleanTitle);
  if (hasProject) await Chat.setProject(id, projectId);
  if (hasArchived) await Chat.setArchived(id, body.archived);

  res.status(200).json({
    success: true,
    data: {
      chat: {
        id,
        title: hasTitle ? cleanTitle : chat.title,
        project_id: hasProject ? projectId : chat.project_id,
        archived: hasArchived ? body.archived : chat.archived_at !== null,
      },
    },
  });
};

// POST /api/chat/chats/:id/share
// Creates a read-only link to the chat (/share/<token>), or updates it.
// The link shows the chat as it is now: messages sent later are not shared
// until the link is updated (like ChatGPT). Returns { shareToken }.
const shareChat = async (req, res) => {
  const id = parseChatId(req.params.id);

  if (!id) {
    return res.status(400).json({
      success: false,
      message: "Chat id must be a positive whole number.",
    });
  }

  const chat = await Chat.findById(id, req.userId);

  if (!chat) {
    return res.status(404).json({ success: false, message: "Chat not found." });
  }

  const messages = await Conversation.findByChat(id);

  if (messages.length === 0) {
    return res
      .status(400)
      .json({ success: false, message: "There is nothing to share yet." });
  }

  // The last message of the version that is shown now
  const lastId = getPath(messages, chat.current_message_id).at(-1).id;
  // 16 random bytes: impossible to guess. Updating keeps the same link.
  const shareToken = chat.share_token || crypto.randomBytes(16).toString("base64url");
  await Chat.setShare(id, shareToken, lastId);

  res.status(200).json({ success: true, data: { shareToken } });
};

// DELETE /api/chat/chats/:id/share
// Deletes the shared link: it stops working at once
const unshareChat = async (req, res) => {
  const id = parseChatId(req.params.id);

  if (!id) {
    return res.status(400).json({
      success: false,
      message: "Chat id must be a positive whole number.",
    });
  }

  if (!(await Chat.findById(id, req.userId))) {
    return res.status(404).json({ success: false, message: "Chat not found." });
  }

  await Chat.setShare(id, null, null);
  res.status(200).json({ success: true, message: "Shared link deleted." });
};

// GET /api/chat/share/:token
// The read-only page of a shared link: the title and the messages up to the
// message that was shared (only text and file info, nothing else about the chat)
const SHARE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{22}$/;

const getSharedChat = async (req, res) => {
  const notFound = () =>
    res.status(404).json({ success: false, message: "Shared chat not found." });

  const { token } = req.params;
  if (!SHARE_TOKEN_PATTERN.test(token)) return notFound();

  const chat = await Chat.findByShareToken(token);
  if (!chat) return notFound();

  const messages = await Conversation.findByChat(chat.id);
  // Never show more than was shared
  if (!messages.some((message) => message.id === chat.shared_message_id)) {
    return notFound();
  }

  const shared = getPath(messages, chat.shared_message_id);
  const attachmentsByMessage = await Attachment.findInfoByConversationIds(
    shared.map((message) => message.id)
  );

  res.status(200).json({
    success: true,
    data: {
      title: chat.title,
      conversations: shared.map(({ id, role, content }) => ({
        id,
        role,
        content,
        attachments: attachmentsByMessage[id] || [],
      })),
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

  const found = await Chat.remove(id, req.userId);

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
// The images attached in this user's chats, newest first ("Images" gallery).
// Only file info: each image itself is loaded from /api/chat/attachments/:id?key=...
const getImages = async (req, res) => {
  const images = await Attachment.findImages(req.userId);

  res.status(200).json({
    success: true,
    data: { images },
  });
};

// POST /api/chat/chats/:id/regenerate   body (optional): { "model": "lite" }
// Asks the AI again for the LAST answer of the shown version ("Regenerate").
// The new answer is added as another version of it ("< 2/2 >"); the old one
// is kept. The same question, its files, the chat's app and history are used.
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

  const chat = await Chat.findById(id, req.userId);

  if (!chat) {
    return res.status(404).json({ success: false, message: "Chat not found." });
  }

  // The last answer of the shown version, and the question it answers
  const messages = await Conversation.findByChat(id);
  const shown = getPath(messages, chat.current_message_id);
  const answerIndex = shown.findLastIndex((m) => m.role === "assistant");
  const question = shown[answerIndex - 1];

  if (answerIndex === -1 || !question || question.role !== "user") {
    return res
      .status(400)
      .json({ success: false, message: "There is no answer to regenerate." });
  }

  // Same context as the first time: the messages before the question
  const history = getHistory(messages, question.parent_id);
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

  const assistantConversation = await saveAnswer(id, question.id, answer);

  // The chat again, now showing the new answer with "< 2/2 >"
  res.status(200).json({
    success: true,
    data: {
      assistantConversation,
      conversations: await loadChatMessages(id, assistantConversation.id),
    },
  });
};

// POST /api/chat/chats/:id/versions   body: { "messageId": 15 }
// "< 2/3 >": show another version of a message. messageId is a message of
// this chat; the chat then shows it and what was written after it.
// Returns the chat's messages in the new version.
const switchVersion = async (req, res) => {
  const id = parseChatId(req.params.id);
  const messageId = parseChatId(req.body?.messageId);

  if (!id) {
    return res.status(400).json({
      success: false,
      message: "Chat id must be a positive whole number.",
    });
  }

  if (!messageId) {
    return res.status(400).json({
      success: false,
      message: "messageId must be a positive whole number.",
    });
  }

  const chat = await Chat.findById(id, req.userId);

  if (!chat) {
    return res.status(404).json({ success: false, message: "Chat not found." });
  }

  const messages = await Conversation.findByChat(id);

  if (!messages.some((message) => message.id === messageId)) {
    return res.status(404).json({ success: false, message: "Message not found." });
  }

  const lastId = findLastInBranch(messages, messageId);
  await Chat.setCurrentMessage(id, lastId);

  res.status(200).json({
    success: true,
    data: { conversations: await loadChatMessages(id, lastId) },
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
  createConversationStream,
  createGuestStream,
  importGuestChat,
  deleteChat,
  getApps,
  getModels,
  regenerateAnswer,
  switchVersion,
  getImages,
  getAttachment,
  getChats,
  updateChat,
  shareChat,
  unshareChat,
  getSharedChat,
  getConversations,
  createConversation,
};
