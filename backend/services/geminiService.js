const axios = require("axios");

// The rules Gemini must follow for every request
const SYSTEM_INSTRUCTION = `You are a helpful AI assistant inside a ChatGPT clone.

You ONLY answer questions about:
- Programming and software development
- Software engineering
- Computer science
- Information technology (including AI/ML, databases, networking, cybersecurity, cloud and DevOps)

If the user's question is NOT related to these topics, do not answer it.
Reply with exactly this message instead:
"I'm designed to help with programming, software engineering, computer science, and IT-related topics. Please ask me a technology-related question."

If the user only greets you (for example "hi"), greet them briefly and invite a technology question.

Format answers in Markdown. Put code in code blocks with the language name (for example \`\`\`javascript).
Explain clearly and simply, as if teaching a university student.`;

// Build the Gemini API URL for a given model name
const getApiUrl = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

// Errors worth retrying with the fallback model:
// 429 = rate limit, 500/503 = Google overloaded, ECONNABORTED = our timeout
const isTemporaryError = (error) =>
  [429, 500, 503].includes(error.response?.status) ||
  error.code === "ECONNABORTED";

/**
 * Sends the request to ONE Gemini model and returns the answer text.
 */
const askModel = async (model, contents) => {
  const response = await axios.post(
    getApiUrl(model),
    {
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents,
    },
    {
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY, // key stays on the server
      },
      timeout: 45000, // give up after 45 seconds
    }
  );

  // Gemini's answer is inside candidates[0].content.parts
  const parts = response.data.candidates?.[0]?.content?.parts || [];
  const answer = parts
    .filter((part) => part.text && !part.thought) // skip internal "thinking" parts
    .map((part) => part.text)
    .join("")
    .trim();

  if (!answer) {
    throw new Error("Gemini returned an empty response");
  }

  return answer;
};

/**
 * Sends the conversation history + new question to Gemini.
 * Tries the main model first; if it is busy, tries the fallback model once.
 * @param {Array<{role: string, content: string}>} history - previous messages from MySQL
 * @param {string} question - the user's new question
 * @returns {Promise<string>} the AI's answer text
 */
const generateAnswer = async (history, question) => {
  // Convert our messages into Gemini's format ("assistant" → "model")
  const contents = history.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));

  // Add the new question at the end
  contents.push({ role: "user", parts: [{ text: question }] });

  const mainModel = process.env.GEMINI_MODEL;
  const fallbackModel = process.env.GEMINI_FALLBACK_MODEL;

  try {
    return await askModel(mainModel, contents);
  } catch (error) {
    // Only switch models for temporary problems, not for e.g. an invalid API key
    if (!fallbackModel || !isTemporaryError(error)) {
      throw error;
    }
    console.warn(`${mainModel} is busy, trying fallback model ${fallbackModel}`);
    return await askModel(fallbackModel, contents);
  }
};

module.exports = { generateAnswer };
