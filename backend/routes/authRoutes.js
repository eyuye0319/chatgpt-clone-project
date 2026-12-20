const express = require("express");
const { signup, login, me, logout } = require("../controllers/authController");
const { requireAuth } = require("../middleware/auth");
const { rateLimit } = require("../middleware/rateLimit");

const router = express.Router();

// Slow down password guessing: 10 failed logins per IP in 15 minutes
const loginLimit = rateLimit({
  max: 10,
  windowMinutes: 15,
  countIf: (status) => status === 401,
  message: "Too many failed logins. Please wait 15 minutes and try again.",
});

// At most 10 new accounts per IP per hour
const signupLimit = rateLimit({
  max: 10,
  windowMinutes: 60,
  countIf: (status) => status === 201,
  message: "Too many new accounts from this network. Please try again later.",
});

router.post("/signup", signupLimit, signup);
router.post("/login", loginLimit, login);
router.get("/me", requireAuth, me);
router.post("/logout", requireAuth, logout);

module.exports = router;
