// Sign up, log in, log out, "who am I" and "Forgot password?".
// Passwords are hashed with scrypt (utils/passwords.js); a login returns a
// random token that the React app sends as  Authorization: Bearer <token>.
const User = require("../models/userModel");
const Session = require("../models/sessionModel");
const Chat = require("../models/chatModel");
const Project = require("../models/projectModel");
const PasswordReset = require("../models/passwordResetModel");
const { hashPassword, verifyPassword } = require("../utils/passwords");
const { isEmailConfigured, sendEmail } = require("../services/emailService");

const MAX_NAME_LENGTH = 50;
const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128; // hashing very long text would be slow
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
const RESET_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes, base64url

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

// The rules for a new password (sign-up and reset). Returns an error or null.
const passwordError = (password) => {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`;
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must contain at least one letter and one number.";
  }
  return null;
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
  const badPassword = passwordError(password);
  if (badPassword) return fail(res, 400, badPassword);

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

// ---- Settings → Account (logged in) ----

// POST /api/auth/change-password   body: { "currentPassword", "newPassword" }
// Every other login of the account ends; this one stays.
const changePassword = async (req, res) => {
  const body = req.body || {};
  const badPassword = passwordError(body.newPassword);
  if (badPassword) return fail(res, 400, badPassword);

  const user = await User.findByIdWithHash(req.userId);
  const current = typeof body.currentPassword === "string" ? body.currentPassword : "";
  if (!user || current.length > MAX_PASSWORD_LENGTH || !(await verifyPassword(current, user.password_hash))) {
    return fail(res, 401, "Your current password is incorrect.");
  }

  await User.updatePassword(user.id, await hashPassword(body.newPassword));
  await Session.removeOthers(user.id, req.token);
  res.status(200).json({ success: true, message: "Password changed." });
};

// DELETE /api/auth/account   body: { "password" }
// Deletes the account with all its chats, files and projects. Cannot be undone.
const deleteAccount = async (req, res) => {
  const password = typeof (req.body || {}).password === "string" ? req.body.password : "";
  const user = await User.findByIdWithHash(req.userId);
  if (!user || password.length > MAX_PASSWORD_LENGTH || !(await verifyPassword(password, user.password_hash))) {
    return fail(res, 401, "Your password is incorrect.");
  }

  await User.removeWithData(user.id);
  res.status(200).json({ success: true, message: "Your account has been deleted." });
};

// ---- "Forgot password?" ----

// The React app's address, for the link in the email. Never taken from the
// request (a fake Host header could otherwise send the link elsewhere).
const appUrl = () =>
  (process.env.APP_URL || (process.env.CORS_ORIGIN || "").split(",")[0].trim() ||
    "http://localhost:5173").replace(/\/+$/, "");

// Online (Render sets RENDER) there must be a real email service
const isOnline = () => Boolean(process.env.RENDER) || process.env.NODE_ENV === "production";

const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const sendResetEmail = async (user, link) => {
  const minutes = PasswordReset.RESET_MINUTES;
  const name = escapeHtml(user.name);
  await sendEmail({
    to: { email: user.email, name: user.name },
    subject: "Reset your ChatGPT Clone password",
    text: `Hi ${user.name},\n\nOpen this link to choose a new password (it works for ${minutes} minutes, once):\n${link}\n\nIf you did not ask for this, ignore this email: your password stays the same.`,
    html: `<p>Hi ${name},</p><p>Click the button to choose a new password. The link works for ${minutes} minutes, once.</p><p><a href="${escapeHtml(link)}" style="display:inline-block;padding:10px 18px;background:#0d0d0d;color:#ffffff;border-radius:999px;text-decoration:none">Reset password</a></p><p style="color:#666">If you did not ask for this, ignore this email: your password stays the same.</p>`,
  });
};

// POST /api/auth/forgot-password   body: { "email": "..." }
// The same answer whether or not the email has an account (nobody can use
// this to find out who has one). The email is sent in the background, so the
// answer also takes the same time.
const forgotPassword = async (req, res) => {
  const { email, error } = parseEmail((req.body || {}).email);
  if (error) return fail(res, 400, error);

  const emailReady = isEmailConfigured();
  if (!emailReady && isOnline()) {
    return fail(res, 503, "Password reset by email is not available right now.");
  }

  res.status(200).json({
    success: true,
    message: "If an account exists for this email, a link to reset the password has been sent.",
  });

  try {
    PasswordReset.removeExpired().catch(() => {});
    const user = await User.findByEmail(email);
    if (!user) return;
    const token = await PasswordReset.create(user.id);
    // In the part after "#": browsers never send it to a server or in a Referer
    const link = `${appUrl()}/reset-password#token=${token}`;
    if (emailReady) {
      await sendResetEmail(user, link);
    } else {
      console.log(`Password reset link for ${user.email} (no email service set up): ${link}`);
    }
  } catch (sendError) {
    console.error("Could not send the password reset email:", sendError.message);
  }
};

// POST /api/auth/reset-password   body: { "token": "...", "password": "new" }
// Sets the new password, ends every login of the account, and logs in here.
const resetPassword = async (req, res) => {
  const body = req.body || {};
  const badPassword = passwordError(body.password);
  if (badPassword) return fail(res, 400, badPassword);

  const expired = "This reset link is invalid or has expired. Please ask for a new one.";
  if (typeof body.token !== "string" || !RESET_TOKEN_PATTERN.test(body.token)) {
    return fail(res, 400, expired);
  }

  const user = await PasswordReset.usePassword(body.token, await hashPassword(body.password));
  if (!user) return fail(res, 400, expired);

  await sendLogin(req, res, 200, user);
};

module.exports = {
  signup,
  login,
  me,
  logout,
  changePassword,
  deleteAccount,
  forgotPassword,
  resetPassword,
};
