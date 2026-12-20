// Every chat route needs a logged-in user: the React app sends the token it
// got from /api/auth/login or /signup as  Authorization: Bearer <token>.
// The user is put in req.user, and req.userId is used by every query, so a
// user only ever sees and changes their own chats.
const Session = require("../models/sessionModel");

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes, base64url

// The token from the Authorization header, or null
const readToken = (req) => {
  const match = /^Bearer (\S+)$/.exec(req.get("Authorization") || "");
  return match && TOKEN_PATTERN.test(match[1]) ? match[1] : null;
};

const requireAuth = async (req, res, next) => {
  const token = readToken(req);
  const user = token ? await Session.findUserByToken(token) : undefined;

  if (!user) {
    return res.status(401).json({
      success: false,
      message: "Please log in.",
    });
  }

  req.user = user;
  req.userId = user.id;
  req.token = token;
  next();
};

module.exports = { requireAuth, readToken };
