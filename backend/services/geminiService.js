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

Any message that names a topic or asks something is a question, even when it is short,
lowercase or has no question mark (for example "what is docker" or "explain recursion").
Answer it directly and fully. Never answer a question with only a greeting, and do not
start answers with "Hello" or a similar greeting.
Only when the whole message is nothing but a greeting (for example "hi" or "hello"),
greet back in one short sentence and invite a technology question.

The user may attach images or PDFs (for example screenshots of code, errors or diagrams).
Use them to answer technology questions. If an attachment is not related to these topics, reply with the same message above.

Format answers in Markdown. Put code in code blocks with the language name (for example \`\`\`javascript).
Explain clearly and simply, as if teaching a university student.`;

// Added to the rules above when the user chose "Deep research".
// The free Gemini tier cannot search the web, so the report must say that
// it comes from the model's own knowledge, and must not invent sources.
const DEEP_RESEARCH_INSTRUCTION = `

DEEP RESEARCH MODE
The user wants a thorough research report on their question. The topic rules above still apply.
Write the report in Markdown with this structure:
1. "## Summary": the answer in 3 to 5 sentences.
2. Several "##" sections that cover, where they apply: background, how it works,
   the main options or approaches (compare them in a Markdown table), code examples,
   best practices, common mistakes, and security or performance points.
3. "## Recommendations": clear, practical advice.
You cannot browse the web, so base the report on your own knowledge only.
Never invent sources, links, quotes or statistics.
End with this line in italics: "This report is based on the AI model's knowledge, without web search. Check the official documentation for recent changes."`;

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
// The request body for Gemini: the rules, the conversation, and the options
const buildBody = (contents, { thinking, deepResearch, app }) => {
  let instruction = SYSTEM_INSTRUCTION;

  // An app (sidebar "Apps" or "Codex") adds its own rules on top of the main ones
  if (app) {
    instruction += `\n\nACTIVE APP: ${app.name}\n${app.instruction}`;
  }
  if (deepResearch) {
    instruction += DEEP_RESEARCH_INSTRUCTION;
  }

  const body = {
    systemInstruction: { parts: [{ text: instruction }] },
    contents,
  };

  // "Thinking" mode: the model reasons longer before answering.
  // Deep research always thinks.
  if (thinking || deepResearch) {
    body.generationConfig = { thinkingConfig: { thinkingLevel: "high" } };
  }

  return body;
};

// Thinking takes longer, a research report longer still
const getTimeout = ({ thinking, deepResearch }) =>
  deepResearch ? 150000 : thinking ? 90000 : 45000;

const getHeaders = () => ({
  "Content-Type": "application/json",
  "x-goog-api-key": process.env.GEMINI_API_KEY, // key stays on the server
});

// The visible text of a Gemini response (internal "thinking" parts are skipped)
const getText = (data) =>
  (data.candidates?.[0]?.content?.parts || [])
    .filter((part) => part.text && !part.thought)
    .map((part) => part.text)
    .join("");

/**
 * Sends the request to ONE Gemini model and returns the answer text.
 */
const askModel = async (model, contents, options) => {
  const response = await axios.post(getApiUrl(model), buildBody(contents, options), {
    headers: getHeaders(),
    timeout: getTimeout(options),
  });

  const answer = getText(response.data).trim();

  if (!answer) {
    throw new Error("Gemini returned an empty response");
  }

  return answer;
};

/**
 * Like askModel, but Gemini sends the answer in small pieces while writing it
 * (Server-Sent Events). onText is called with each new piece of text.
 * signal: lets the caller cancel the request (the user pressed Stop).
 * Returns the whole answer.
 */
const streamModel = async (model, contents, options, onText, signal) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;

  const response = await axios.post(url, buildBody(contents, options), {
    headers: getHeaders(),
    timeout: getTimeout(options), // time until Gemini starts answering
    responseType: "stream",
    signal,
  });

  const stream = response.data;
  stream.setEncoding("utf8"); // letters split between two pieces stay intact

  // Each event is a line "data: {json}"; a piece may end in the middle of a line
  let buffer = "";
  let answer = "";
  for await (const piece of stream) {
    buffer += piece;
    let lineEnd;
    while ((lineEnd = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, lineEnd).trim();
      buffer = buffer.slice(lineEnd + 1);
      if (!line.startsWith("data:")) continue;

      const text = getText(JSON.parse(line.slice(5)));
      if (text) {
        answer += text;
        onText(text);
      }
    }
  }

  if (!answer.trim()) {
    throw new Error("Gemini returned an empty response");
  }

  return answer.trim();
};

// The models the user can pick in the header. Both come from .env;
// "flash" is the normal one, "lite" is faster and lighter.
const getModelChoices = () =>
  [
    {
      id: "flash",
      name: "Gemini Flash",
      description: "Great for most questions",
      model: process.env.GEMINI_MODEL,
    },
    {
      id: "lite",
      name: "Gemini Flash-Lite",
      description: "Fastest answers",
      model: process.env.GEMINI_FALLBACK_MODEL,
    },
  ].filter((choice) => choice.model); // hide a choice whose model is not set

// Our messages in Gemini's format ("assistant" → "model"), then the new
// question with its files as base64 "inlineData"
const buildContents = (history, question, files) => {
  const contents = history.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));

  // Add the new question at the end, with its files as base64 "inlineData"
  contents.push({
    role: "user",
    parts: [
      { text: question },
      ...files.map((file) => ({
        inlineData: { mimeType: file.mimeType, data: file.buffer.toString("base64") },
      })),
    ],
  });

  return contents;
};

// The chosen model goes first; the other one is the fallback when it is busy
const getModelOrder = (modelChoice) => {
  const flash = process.env.GEMINI_MODEL;
  const lite = process.env.GEMINI_FALLBACK_MODEL;
  return modelChoice === "lite" && lite ? [lite, flash] : [flash, lite];
};

/**
 * Sends the conversation history + new question to Gemini.
 * Tries the main model first; if it is busy, tries the fallback model once.
 * @param {Array<{role: string, content: string}>} history - previous messages from MySQL
 * @param {string} question - the user's new question
 * @param {object} [options]
 * @param {Array<{mimeType: string, buffer: Buffer}>} [options.files] - images/PDFs sent with the question
 * @param {boolean} [options.thinking] - reason longer before answering
 * @param {boolean} [options.deepResearch] - write a long, structured report
 * @param {{name: string, instruction: string}} [options.app] - app whose rules to add
 * @param {string} [options.modelChoice] - "flash" (default) or "lite", from the header
 * @returns {Promise<string>} the AI's answer text
 */
const generateAnswer = async (
  history,
  question,
  {
    files = [],
    thinking = false,
    deepResearch = false,
    app = null,
    modelChoice = "flash",
  } = {}
) => {
  const contents = buildContents(history, question, files);
  const [mainModel, fallbackModel] = getModelOrder(modelChoice);
  const options = { thinking, deepResearch, app };

  try {
    return await askModel(mainModel, contents, options);
  } catch (error) {
    // Only switch models for temporary problems, not for e.g. an invalid API key
    if (!fallbackModel || !isTemporaryError(error)) {
      throw error;
    }
    console.warn(`${mainModel} is busy, trying fallback model ${fallbackModel}`);
    return await askModel(fallbackModel, contents, options);
  }
};

/**
 * Streaming version of generateAnswer, for the answer to appear word by word.
 * Same options, plus onText (called with each new piece) and signal (Stop).
 * If the chosen model is busy before it has written anything, the other
 * model is tried; once text has been sent, the answer cannot switch models.
 */
const streamAnswer = async (
  history,
  question,
  {
    files = [],
    thinking = false,
    deepResearch = false,
    app = null,
    modelChoice = "flash",
    onText,
    signal,
  } = {}
) => {
  const contents = buildContents(history, question, files);
  const [mainModel, fallbackModel] = getModelOrder(modelChoice);
  const options = { thinking, deepResearch, app };

  let hasText = false;
  const handleText = (text) => {
    hasText = true;
    onText(text);
  };

  try {
    return await streamModel(mainModel, contents, options, handleText, signal);
  } catch (error) {
    if (hasText || signal?.aborted || !fallbackModel || !isTemporaryError(error)) {
      throw error;
    }
    console.warn(`${mainModel} is busy, trying fallback model ${fallbackModel}`);
    return await streamModel(fallbackModel, contents, options, handleText, signal);
  }
};

module.exports = { generateAnswer, streamAnswer, getModelChoices };
