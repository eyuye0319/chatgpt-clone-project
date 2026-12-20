// Password hashing with scrypt (built into Node.js, no extra package).
// The password itself is never saved: only a random salt and the hash.
// Saved format: "scrypt:<salt>:<hash>" (both base64).
const crypto = require("crypto");
const { promisify } = require("util");

const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;

const hashPassword = async (password) => {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, KEY_LENGTH);
  return `scrypt:${salt.toString("base64")}:${hash.toString("base64")}`;
};

// true if the password matches the saved hash
const verifyPassword = async (password, saved) => {
  const [scheme, saltText, hashText] = String(saved).split(":");
  if (scheme !== "scrypt" || !saltText || !hashText) return false;

  const expected = Buffer.from(hashText, "base64");
  const actual = await scrypt(password, Buffer.from(saltText, "base64"), expected.length);
  // timingSafeEqual: comparing takes the same time whether it matches or not
  return crypto.timingSafeEqual(actual, expected);
};

module.exports = { hashPassword, verifyPassword };
