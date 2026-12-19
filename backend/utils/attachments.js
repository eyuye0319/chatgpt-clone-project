// Checks the files sent with a question and turns them into Buffers.

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
const MAX_FILES = 3;
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB per file
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * @param {unknown} raw - req.body.attachments: [{ name, mimeType, data (base64) }]
 * @returns {{ files: Array<{name, mimeType, buffer}> } | { error: string }}
 */
const parseAttachments = (raw) => {
  if (raw === undefined || raw === null) return { files: [] };

  if (!Array.isArray(raw)) {
    return { error: "attachments must be a list." };
  }
  if (raw.length > MAX_FILES) {
    return { error: `You can attach up to ${MAX_FILES} files.` };
  }

  const files = [];
  for (const item of raw) {
    const { name, mimeType, data } = item || {};

    if (typeof name !== "string" || name.trim() === "" || name.length > 255) {
      return { error: "Each file needs a name (maximum 255 characters)." };
    }
    if (!ALLOWED_TYPES.includes(mimeType)) {
      return { error: `${name}: only PNG, JPEG, WebP images and PDF files are supported.` };
    }
    if (typeof data !== "string" || !BASE64_PATTERN.test(data)) {
      return { error: `${name}: file data is invalid.` };
    }

    const buffer = Buffer.from(data, "base64");
    if (buffer.length === 0) {
      return { error: `${name}: file is empty.` };
    }
    if (buffer.length > MAX_FILE_BYTES) {
      return { error: `${name}: file is larger than 5 MB.` };
    }

    files.push({ name: name.trim(), mimeType, buffer });
  }

  return { files };
};

module.exports = { parseAttachments, ALLOWED_TYPES, MAX_FILES, MAX_FILE_BYTES };
