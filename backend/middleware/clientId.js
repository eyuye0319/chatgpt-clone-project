// Private chats per browser, without accounts: the React app makes a random
// id once (saved in localStorage) and sends it in the X-Client-Id header.
// Chats and projects are saved with it, and only that id can see them.
// The id is random and long, so it cannot be guessed.
const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

const requireClientId = (req, res, next) => {
  const clientId = req.get("X-Client-Id");

  if (!clientId || !CLIENT_ID_PATTERN.test(clientId)) {
    return res.status(400).json({
      success: false,
      message: "Missing or invalid X-Client-Id header.",
    });
  }

  req.clientId = clientId;
  next();
};

module.exports = { requireClientId };
