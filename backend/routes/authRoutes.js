const express = require("express");
const {
  signup,
  login,
  me,
  logout,
  changePassword,
  deleteAccount,
  forgotPassword,
  resetPassword,
} = require("../controllers/authController");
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

// "Forgot password?": at most 5 emails per IP per hour (no flooding inboxes)
const forgotLimit = rateLimit({
  max: 5,
  windowMinutes: 60,
  countIf: (status) => status === 200,
  message: "Too many reset emails from this network. Please try again later.",
});

// Wrong reset links: 10 per IP in 15 minutes
const resetLimit = rateLimit({
  max: 10,
  windowMinutes: 15,
  countIf: (status) => status === 400,
  message: "Too many tries. Please wait 15 minutes and try again.",
});

router.post("/signup", signupLimit, signup);
router.post("/forgot-password", forgotLimit, forgotPassword);
router.post("/reset-password", resetLimit, resetPassword);
router.post("/login", loginLimit, login);
router.get("/me", requireAuth, me);
router.post("/logout", requireAuth, logout);

// Wrong current passwords in Settings: 10 per IP in 15 minutes
const passwordCheckLimit = rateLimit({
  max: 10,
  windowMinutes: 15,
  countIf: (status) => status === 401,
  message: "Too many wrong passwords. Please wait 15 minutes and try again.",
});

router.post("/change-password", requireAuth, passwordCheckLimit, changePassword);
router.delete("/account", requireAuth, passwordCheckLimit, deleteAccount);

module.exports = router;
