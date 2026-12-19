# How the Gemini AI Integration Works

The code lives in `backend/services/geminiService.js` and is called from `createConversation` in `backend/controllers/chatController.js`.

## Request flow

```
POST /api/chat/conversations  { "question": "..." }
  1. Validate the question (400 if missing, empty, not text or too long)
  2. Load the last 10 messages of the same chat from MySQL (context)
  3. Send system instruction + history + question to Gemini
  4. Save the question and the answer in MySQL
  5. Return both messages (201)
```

## System instruction

The system instruction is a set of hidden rules sent with every request. It is sent in its own `systemInstruction` field, separate from the chat messages, so the model treats it as its main rules rather than as part of the conversation.

It tells the model to:

- Only answer programming, software engineering, computer science and IT questions (including AI/ML, databases, networking, cybersecurity, cloud and DevOps).
- Reply to any other question with exactly: *"I'm designed to help with programming, software engineering, computer science, and IT-related topics. Please ask me a technology-related question."*
- Format answers in Markdown with labelled code blocks, which the frontend renders with `react-markdown`.

## Conversation context

Gemini is **stateless**: it does not remember earlier requests. To support follow-up questions such as "Why is that useful?", the backend sends recent history with every request:

```json
{
  "systemInstruction": { "parts": [{ "text": "You ONLY answer questions about..." }] },
  "contents": [
    { "role": "user",  "parts": [{ "text": "What is a closure?" }] },
    { "role": "model", "parts": [{ "text": "A closure is..." }] },
    { "role": "user",  "parts": [{ "text": "Why is that useful?" }] }
  ]
}
```

- The database stores the AI's role as `assistant`; Gemini calls it `model`, so the service converts it.
- Only the last 10 messages are sent, to keep requests fast and within free-tier limits.
- History comes only from the **same chat**. A new chat starts with no history, so separate chats never mix topics.
- History must start with a `user` message, so leading `assistant` messages are dropped.

## Attached files and Thinking (the "+" menu)

**Files.** Images and PDFs travel from the browser as base64 text. The backend checks them (type, size, count), then adds each one to the question as an `inlineData` part:

```json
{
  "role": "user",
  "parts": [
    { "text": "Why does this code crash?" },
    { "inlineData": { "mimeType": "image/png", "data": "iVBORw0KGgo..." } }
  ]
}
```

Gemini reads the image or PDF together with the text. The system instruction also covers files: a screenshot of code or an error is answered, an off-topic picture gets the polite rejection. Files are saved in the `attachments` table, but only the newest question's files are sent to Gemini; earlier messages are sent as text only, to keep requests small.

**Thinking.** When Thinking is on, the request adds:

```json
{ "generationConfig": { "thinkingConfig": { "thinkingLevel": "high" } } }
```

The model then reasons longer before answering (better for tricky questions, but slower), so the timeout is raised from 45 to 90 seconds.

**Deep research.** Chosen in the sidebar or the + menu, for one question. It adds a second block of rules to the system instruction that asks for a structured Markdown report: a summary, sections (background, how it works, a comparison table, code examples, best practices, common mistakes) and recommendations. Thinking is always on, and the timeout is 150 seconds.

ChatGPT's Deep research searches the web, but Google Search grounding is not in the Gemini free tier. So the rules tell the model to use only its own knowledge, **never to invent sources, links or statistics**, and to end with: *"This report is based on the AI model's knowledge, without web search. Check the official documentation for recent changes."* The topic rules still apply: an off-topic research question gets the normal rejection.

**Apps and Codex.** An app is a ready-made helper (for example SQL Helper or Regex Builder). Its rules are added to the system instruction under `ACTIVE APP: <name>`. The rules are stored only in `backend/services/apps.js`: the browser sends just an app id from a fixed list, so a user cannot send their own instructions to the model this way. The chat saves its `app_id`, so follow-up questions use the same app. The Codex page uses a hidden `codex` app, a code reviewer that shows complete corrected code and lists its changes. It builds a request like *"Find bugs and security problems in this code and show the fixed version"* followed by the code in a fenced block. The code is only read by the model, never run.

**Not available on the free tier.** Testing the API key showed that image generation (`limit: 0`) and Google Search grounding (429) are not included in the free tier, so these menu items are shown disabled instead of pretending to work.

## Streaming (answers word by word)

The app sends questions to `POST /api/chat/conversations/stream`. The backend calls Gemini's `streamGenerateContent?alt=sse` endpoint (axios with `responseType: "stream"`) and forwards each piece of text to the browser as soon as it arrives, as one JSON line (`{"type":"text","text":"..."}`). The browser reads the lines with `fetch` and `response.body.getReader()` and adds each piece to the answer on screen.

- The question is saved **before** Gemini is asked, so the chat appears in Recents right away (`start` event).
- When the answer is finished it is saved and the `done` event carries the saved message.
- **Stop:** the browser aborts the request. The server notices the closed connection (`res.on("close")`), aborts the Gemini request with an `AbortController`, and saves the text written so far. A moment later the browser reloads the chat, so the screen shows exactly what was saved.
- **Errors:** the fallback model is only tried if no text was sent yet (otherwise the user would see two answers mixed). On failure the saved question is removed again, so a failed question does not stay in the chat.

## Versions: Regenerate and Edit

Every message stores `parent_id`, the message it follows. Regenerate adds a new answer with the same parent as the old answer, and Edit adds a new question with the same parent as the old question. So a chat is a small tree, and `chats.current_message_id` remembers which path through it is shown (`backend/utils/messageTree.js`).

The history sent to Gemini is always the **shown path** up to the new message: after an edit, Gemini only sees the messages before the edited question, and a follow-up question in an older version uses that version's messages. The edited question's files are sent again. If the AI fails, the new question is removed and the chat shows the version it showed before.

## Model selection and fallback

The header's model picker sends `model: "flash"` or `"lite"` with each question (and with Regenerate). The chosen model is asked first and the other one is the fallback, so a busy model never leaves the user without an answer.

| Setting                 | Value                   | Purpose                                     |
| ----------------------- | ----------------------- | ------------------------------------------- |
| `GEMINI_MODEL`          | `gemini-3.5-flash`      | Main model (free tier)                      |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite` | Used when the main model is busy            |

The models were chosen by testing which models the API key could actually use. Older models such as `gemini-2.5-flash` returned "no longer available to new users".

If the main model returns **429** (rate limit), **500/503** (overloaded) or times out, the service retries once with the fallback model. Permanent errors, such as an invalid API key or a wrong model name, are not retried.

## Error handling and security

| Situation                 | Status | Message sent to the user                                          |
| ------------------------- | ------ | ----------------------------------------------------------------- |
| Invalid question          | 400    | Specific validation message                                       |
| Gemini fails (both models) | 502    | "The AI service is not available right now. Please try again."    |
| Database error            | 500    | "Something went wrong on the server. Please try again later."     |

- The real error is only printed in the server terminal, never sent to the browser.
- The API key is read from `backend/.env` and sent in the `x-goog-api-key` header. It never reaches the React frontend.
- The answer is saved only after Gemini succeeds, so the database never has a question without an answer.
- All SQL queries use `?` placeholders to prevent SQL injection.
