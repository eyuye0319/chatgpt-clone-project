// Sign up, log in, log out and "who am I".
// Passwords are hashed with scrypt (utils/passwords.js); a login returns a
// random token that the React app sends as  Authorization: Bearer <token>.
const User = require("../models/userModel");
const Session = require("../models/sessionModel");
const Chat = require("../models/chatModel");
const Project = require("../models/projectModel");
const { hashPassword, verifyPassword } = require("../utils/passwords");

const MAX_NAME_LENGTH = 50;
const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128; // hashing very long text would be slow
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

// Used when the email is unknown, so a wrong email takes as long as a wrong
// password (the answer time does not tell which emails have an account)
let dummyHash;
const getDummyHash = async () => (dummyHash ??= await hashPassword("not-a-real-password"));

const fail = (res, status, message) => res.status(status).json({ success: false, message });

// Emails are compared without case: "Me@Mail.com" is "me@mail.com"
const parseEmail = (value) => {
  if (typeof value !== "string") return { error: "Email is required." };
  const email = value.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > MAX_EMAIL_LENGTH) {
    return { error: "Please enter a valid email address." };
  }
  return { email };
};

// Chats made in this browser before logging in (with its X-Client-Id, from
// the time before accounts) move into the account
const claimBrowserChats = async (req, userId) => {
  const clientId = req.get("X-Client-Id");
  if (clientId && CLIENT_ID_PATTERN.test(clientId)) {
    await Chat.claim(clientId, userId);
    await Project.claim(clientId, userId);
  }
};

// The answer of a successful sign-up or login
const sendLogin = async (req, res, status, user) => {
  await claimBrowserChats(req, user.id);
  const token = await Session.create(user.id);
  res.status(status).json({
    success: true,
    data: { user: { id: user.id, name: user.name, email: user.email }, token },
  });
};

// POST /api/auth/signup   body: { "name": "Abebe", "email": "...", "password": "..." }
const signup = async (req, res) => {
  const body = req.body || {};

  const name = typeof body.name === "string" ? body.name.replace(/\s+/g, " ").trim() : "";
  if (!name) return fail(res, 400, "Name is required.");
  if (name.length > MAX_NAME_LENGTH) {
    return fail(res, 400, `Name must be ${MAX_NAME_LENGTH} characters or fewer.`);
  }

  const { email, error } = parseEmail(body.email);
  if (error) return fail(res, 400, error);

  const { password } = body;
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return fail(res, 400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return fail(res, 400, `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`);
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return fail(res, 400, "Password must contain at least one letter and one number.");
  }

  if (await User.findByEmail(email)) {
    return fail(res, 409, "An account with this email already exists. Please log in.");
  }

  let user;
  try {
    user = await User.create({ name, email, passwordHash: await hashPassword(password) });
  } catch (dbError) {
    // Two sign-ups with the same email at the same moment
    if (dbError.code === "ER_DUP_ENTRY") {
      return fail(res, 409, "An account with this email already exists. Please log in.");
    }
    throw dbError;
  }

  await sendLogin(req, res, 201, user);
};

// POST /api/auth/login   body: { "email": "...", "password": "..." }
const login = async (req, res) => {
  const body = req.body || {};
  const { email } = parseEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password || password.length > MAX_PASSWORD_LENGTH) {
    return fail(res, 401, "Email or password is incorrect.");
  }

  const user = await User.findByEmail(email);
  const correct = await verifyPassword(password, user ? user.password_hash : await getDummyHash());

  // The same answer for an unknown email and a wrong password
  if (!user || !correct) return fail(res, 401, "Email or password is incorrect.");

  Session.removeExpired().catch(() => {}); // tidy up now and then, never blocks
  await sendLogin(req, res, 200, user);
};

// GET /api/auth/me   → the logged-in user (the app checks its saved token)
const me = (req, res) => {
  res.status(200).json({ success: true, data: { user: req.user } });
};

// POST /api/auth/logout   → this token stops working at once
const logout = async (req, res) => {
  await Session.remove(req.token);
  res.status(200).json({ success: true, message: "Logged out." });
};

module.exports = { signup, login, me, logout };
