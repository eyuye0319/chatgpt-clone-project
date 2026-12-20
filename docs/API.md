# API Reference

Base URL: `http://localhost:3777/api`

All responses are JSON and include a `success` field. Errors also include a `message` field, which the frontend shows in the chat.

## Accounts and logging in

Every `/chat/...` endpoint needs a logged-in user, except the public ones listed below. Sign up or log in to get a **token**, then send it with every request:

```
Authorization: Bearer <token>
```

Each user only sees and changes their own chats, messages, projects and images. Another user's chat is answered with `404 Chat not found.`, as if it did not exist. A missing, wrong, expired or logged-out token gets `401 Please log in.`, and the React app then goes back to guest mode and opens the Log in window.

**How passwords and tokens are kept safe**
- The password is never saved. Only a **scrypt** hash with a random salt is stored (`users.password_hash`, see `backend/utils/passwords.js`).
- The token is 32 random bytes. The database keeps only its **SHA-256 hash** (`sessions.token_hash`), so a copy of the database cannot be used to log in. A token works for 30 days; **Log out** deletes it at once.
- A wrong password and an unknown email get the same answer, `401 Email or password is incorrect.`, and take the same time.
- **10 failed logins** from one IP address within 15 minutes block further logins from it for the rest of those 15 minutes (`429`). At most 10 new accounts per IP per hour.

Logging in is optional: guests chat with [`POST /chat/guest/stream`](#post-chatgueststream), which saves nothing.

**Public endpoints** (no login): `POST /chat/guest/stream`, `GET /chat/share/:token`, `GET /chat/attachments/:id?key=...`, `GET /chat/apps` and `GET /chat/models`.

**Chats from before accounts:** for a while each browser had its own chats, saved with a random browser id. The React app sends that id as `X-Client-Id` when signing up or logging in, and the chats and projects of that browser move into the account.

### POST `/auth/signup` → `201 Created`

```json
{ "name": "Abebe Kebede", "email": "abebe@example.com", "password": "my-secret-pass-9" }
```

- `name`: 1–50 characters.
- `email`: a valid address, at most 254 characters. Saved in lowercase, so `Abebe@Example.com` is the same account.
- `password`: 8–128 characters, with at least one letter and one number.

Returns the user and a token (the user is logged in at once):

```json
{
  "success": true,
  "data": {
    "user": { "id": 1, "name": "Abebe Kebede", "email": "abebe@example.com" },
    "token": "Xq3Vh0xLr8mK2pYtB1sWcZa9Xq3Vh0xLr8mK2pYtB1s"
  }
}
```

`409` when the email already has an account.

### POST `/auth/login` → `200 OK`

```json
{ "email": "abebe@example.com", "password": "my-secret-pass-9" }
```

Returns the same `{ user, token }` as sign-up. `401 Email or password is incorrect.` otherwise.

### GET `/auth/me` → `200 OK`

With `Authorization: Bearer <token>`: `{ "user": { "id", "name", "email" } }`. The app calls it on start to check a saved login.

### POST `/auth/logout` → `200 OK`

With `Authorization: Bearer <token>`: the token stops working at once.

### POST `/auth/change-password` → `200 OK`

With the login token: `{ "currentPassword": "...", "newPassword": "..." }`. The new password follows the sign-up rules. Every other login of the account ends; this one stays. A wrong current password: `401 Your current password is incorrect.` (it does not end the login). At most 10 wrong passwords per IP in 15 minutes (`429`).

### DELETE `/auth/account` → `200 OK`

With the login token: `{ "password": "..." }`. Deletes the account with **all** its chats, messages, files, projects, logins and reset links, in one transaction. Cannot be undone. A wrong password: `401 Your password is incorrect.`

### POST `/auth/forgot-password` → `200 OK`

`{ "email": "abebe@example.com" }`. If the email has an account, it gets a link to `<APP_URL>/reset-password#token=<token>` (sent with EmailJS or Brevo; see [DEPLOY.md](DEPLOY.md#5-password-reset-emails)). The answer is always the same, `"If an account exists for this email, a link to reset the password has been sent."`, so nobody can use it to find out who has an account.

- A link works **once**, for **30 minutes**. Asking again makes the older link stop working. Only a SHA-256 hash of the token is stored.
- The token is after `#`, so browsers never send it to a server or in a `Referer`.
- At most 5 emails per IP per hour (`429`).
- Without email settings, locally the link is printed in the backend terminal; online (Render) the answer is `503 Password reset by email is not available right now.`

### POST `/auth/reset-password` → `200 OK`

`{ "token": "<from the link>", "password": "new-password-2" }`. The new password follows the sign-up rules. Every login of the account ends (so a stolen login stops working), and the answer logs in here: `{ "user", "token" }` like `/auth/login`. A wrong, used or expired link: `400 This reset link is invalid or has expired. Please ask for a new one.`

---

## POST `/chat/chats/import` → `201 Created`

Saves the chat made as a guest (before logging in) as a new chat of the user. The React app calls it right after logging in or signing up.

```json
{
  "messages": [
    { "role": "user", "content": "What is Docker?" },
    { "role": "assistant", "content": "Docker runs apps in containers..." }
  ],
  "appId": null
}
```

1 to 40 messages, starting with a question; each text up to 50,000 characters. `appId` is optional (an app id from `GET /chat/apps`). Answer: `{ "chat": { "id", "title", "project_id", "app_id" } }`. Files are not saved: a guest's files only exist in the browser.

---

## GET `/chat/chats`

Returns all chats that are not archived, most recently used first. The sidebar shows them under **Recents**. Each chat has `share_token` (`null` when it has no shared link).

### Query parameters

| Name     | Required | Rules |
| -------- | -------- | ----- |
| `archived` | No     | `true` returns the **archived** chats instead (Settings → Archived chats), most recently archived first. `400` for anything other than `true` or `false`. |
| `search` | No       | Text, at most 100 characters. Returns only chats whose title **or any message** contains it (case-insensitive). Empty or spaces only → all chats. Used by **Search chats** (Ctrl+K). |

Example: `GET /chat/chats?search=docker`. `%` and `_` are searched as normal characters, and the text is passed to MySQL as a parameter, never pasted into the SQL. At most 50 results.

Errors: `400` when `search` is given more than once (`?search=a&search=b`) or is longer than 100 characters.

### Response `200 OK`

```json
{
  "success": true,
  "data": {
    "chats": [
      {
        "id": 3,
        "title": "What is SQL injection?",
        "created_at": "2026-12-19T14:53:09.000Z",
        "updated_at": "2026-12-19T14:53:09.000Z"
      },
      {
        "id": 2,
        "title": "What is a closure in JavaScript?",
        "created_at": "2026-12-19T14:51:36.000Z",
        "updated_at": "2026-12-19T14:52:10.000Z"
      }
    ]
  }
}
```

A chat's `title` is its first question, shortened to 50 characters. `updated_at` changes every time a question is added, which moves the chat to the top.

---

## PATCH `/chat/chats/:id`

Renames a chat, moves it into or out of a project, and/or archives it (sidebar **"..." → Rename**, **Move to project** and **Archive**). The chat keeps its place in Recents: `updated_at` does not change.

### Request body

Send `title`, `projectId` and/or `archived`:

```json
{ "title": "Docker basics" }
{ "projectId": 3 }
{ "projectId": null }
{ "archived": true }
```

| Field       | Rules |
| ----------- | ----- |
| `title`     | Text, at most 100 characters. Extra spaces and line breaks are collapsed into single spaces. |
| `projectId` | A project id moves the chat into that project; `null` takes it out (back to Recents). |
| `archived`  | `true` hides the chat from Recents and search; `false` brings it back. Sending a new question in an archived chat also brings it back. |

### Response `200 OK`

```json
{
  "success": true,
  "data": { "chat": { "id": 5, "title": "Docker basics", "project_id": 3 } }
}
```

Errors: `400` for an invalid id, title or projectId, or when neither field is sent; `404` when the chat or the project does not exist.

---

## Shared links

**Share** (header button or **"..." → Share**) creates a read-only link like ChatGPT's: `/share/<token>` in the browser. The token is 16 random bytes (22 characters), so links cannot be guessed. The link shows the chat **as it was when the link was created or updated**: messages sent later are not shared.

> This app has no user accounts, so anyone who can open the app could also open its chats. The link only matters once the app is online; then anyone with the link can read that one chat.

### POST `/chat/chats/:id/share`

Creates the link, or updates it to include the newest messages (the token stays the same). Response: `{ "shareToken": "rQaFYsaqa12mqhnihWPm8g" }`. Errors: `400` for an invalid id or a chat with no messages, `404` when the chat does not exist.

### DELETE `/chat/chats/:id/share`

Deletes the link; it stops working at once. `404` when the chat does not exist.

### GET `/chat/share/:token`

Used by the read-only page. Returns only the title and the shared messages (role, content and file info), nothing else about the chat:

```json
{
  "success": true,
  "data": {
    "title": "What is npm?",
    "conversations": [
      { "id": 1, "role": "user", "content": "What is npm?", "attachments": [] },
      { "id": 2, "role": "assistant", "content": "npm is...", "attachments": [] }
    ]
  }
}
```

`404` for an unknown, deleted or malformed link.

---

## DELETE `/chat/chats/:id`

Deletes a chat with **all its messages and attached files** (sidebar **"..." → Delete**, after a "Delete chat?" confirmation). MySQL removes the messages and files through `ON DELETE CASCADE`.

### Response `200 OK`

```json
{ "success": true, "message": "Chat deleted." }
```

Errors: `400` for an invalid id, `404` when the chat does not exist.

---

## GET `/chat/conversations?chatId=2`

Returns the messages of one chat, oldest first. The frontend calls this when the page loads (for the most recent chat) and when a chat is clicked in the sidebar.

When Regenerate or Edit created several **versions** of a message, only the version that is shown is returned. Such messages have a `versions` field for the "< 2/3 >" buttons:

```json
{ "id": 15, "role": "assistant", "content": "...", "versions": { "current": 2, "total": 3, "previousId": 12, "nextId": 18 } }
```

| Query     | Required | Description                                                  |
| --------- | -------- | ------------------------------------------------------------ |
| `chatId`  | No       | Positive whole number. Without it, all messages of all of the user's chats are returned. |

### Response `200 OK`

```json
{
  "success": true,
  "data": {
    "conversations": [
      {
        "id": 17,
        "role": "user",
        "content": "What is a REST API?",
        "created_at": "2026-11-20T09:15:02.000Z"
      },
      {
        "id": 18,
        "role": "assistant",
        "content": "A REST API is an architectural style that...",
        "created_at": "2026-11-20T09:15:05.000Z"
      }
    ]
  }
}
```

| Field        | Type   | Description                         |
| ------------ | ------ | ----------------------------------- |
| `id`         | number | Unique message ID                   |
| `role`       | string | `"user"` or `"assistant"`           |
| `content`    | string | Message text (assistant uses Markdown) |
| `created_at` | string | When the message was saved (UTC)    |

---

## POST `/chat/conversations`

Sends a question to the AI, saves the question and the answer, and returns both.

### Request body

```json
{
  "question": "What is a closure in JavaScript?",
  "chatId": 2
}
```

| Field      | Type   | Rules                                                         |
| ---------- | ------ | ------------------------------------------------------------- |
| `question` | string | Required, not empty, max 10,000 characters (room for pasted code) |
| `chatId`   | number | Optional. Adds the question to this chat. Without it (or `null`), a **new chat** is created, titled after the question. |
| `attachments` | array | Optional, up to 3 files: `[{ "name": "error.png", "mimeType": "image/png", "data": "<base64>" }]`. PNG, JPEG, WebP or PDF, max 5 MB each. |
| `thinking` | boolean | Optional. `true` makes the model think longer before answering ("Thinking" in the + menu). |
| `deepResearch` | boolean | Optional. `true` asks for a long, structured research report ("Deep research" in the sidebar or the + menu). Always thinks; no web search. |
| `model` | string | Optional. `"flash"` (default) or `"lite"`: the model picked in the header (see `GET /chat/models`). The other model is the fallback when the chosen one is busy. `400 Unknown model.` for any other value. |
| `appId` | string | Optional. Only used when a new chat is created: the chat starts with this app (an id from `GET /chat/apps`, or `"codex"` for the Codex page) and keeps it for all follow-up questions. `400 Unknown app.` for any other value. |
| `projectId` | number | Optional. Only used when a new chat is created (no `chatId`): the chat is created inside this project. `404` if the project does not exist. |
| `editMessageId` | number | Optional. **Edit** a question already sent: the id of a user message in this chat (`chatId` is required). The new question becomes another **version** of it: it follows the same earlier messages, and the old question and its answers stay available with "< 1/2 >". Gemini only gets the messages before it as history. If no new `attachments` are sent, the edited question's files are kept. If the AI fails, the chat shows the previous version again. `404` if the message is not a question in this chat. On the stream route the `done` event then also has `conversations`: the chat with its version info. |

Only the history of the same chat is sent to Gemini as context, so separate chats do not mix. Files are sent to Gemini with the question they belong to, and saved in MySQL. In the response and in GET, each user message has an `attachments` list of `{ id, name, mimeType }` (no file bytes).

### Response `201 Created`

```json
{
  "success": true,
  "data": {
    "chat": {
      "id": 2,
      "title": "What is a closure in JavaScript?"
    },
    "userConversation": {
      "id": 19,
      "role": "user",
      "content": "What is a closure in JavaScript?"
    },
    "assistantConversation": {
      "id": 20,
      "role": "assistant",
      "content": "A **closure** is a function that..."
    }
  }
}
```

`chat` is the chat the messages were saved in: the existing one, or the new one. The frontend keeps that chat open for the next question.

Off-topic questions also return `201`; the assistant's `content` is the polite rejection message.

---

## POST `/chat/conversations/stream`

Same request body as `POST /chat/conversations`, but the answer is sent **piece by piece** while Gemini writes it. The app uses this route so answers appear word by word.

If the request is invalid (missing question, unknown chat, …) the response is the normal JSON error (`400`/`404`). Otherwise the response is `200` with `Content-Type: application/x-ndjson`: one JSON object per line.

```text
{"type":"start","chat":{"id":2,"title":"..."},"userConversation":{"id":19,"role":"user","content":"..."}}
{"type":"text","text":"A **closure** is"}
{"type":"text","text":" a function that..."}
{"type":"done","assistantConversation":{"id":20,"role":"assistant","content":"A **closure** is a function that..."}}
```

| Event   | When |
| ------- | ---- |
| `start` | The question is saved. `chat` is the existing chat or the new one. |
| `text`  | The next piece of the answer. Add it to the end of the answer. |
| `done`  | The answer is finished and saved. |
| `error` | Gemini failed. `message` is a safe text for the user. The question is removed again; `chatRemoved: true` means the new chat was removed too. |

**Stop:** when the client closes the connection (the Stop button aborts the `fetch`), the server stops Gemini and saves the part already written. If nothing was written yet, it saves *"Stopped before an answer was written."*

---

## POST `/chat/guest/stream`

Chat **without logging in**, like ChatGPT. Nothing is saved: there is no chat, no message ids and no files stored. So the AI knows what was said before, the client sends the chat so far as `history`.

```json
{
  "question": "And how is it different from a virtual machine?",
  "history": [
    { "role": "user", "content": "What is Docker?" },
    { "role": "assistant", "content": "Docker runs apps in containers..." }
  ],
  "thinking": false,
  "deepResearch": false,
  "appId": null,
  "model": "flash"
}
```

`question`, `attachments`, `thinking`, `deepResearch`, `appId` and `model` work as in `POST /chat/conversations`. `history` is optional: at most 40 messages, each `{ "role": "user" | "assistant", "content": "text" }` (up to 50,000 characters); only the last ones are used.

The answer is NDJSON like `/chat/conversations/stream`, without ids:

```text
{"type":"start"}
{"type":"text","text":"A virtual machine runs"}
{"type":"done","assistantConversation":{"role":"assistant","content":"A virtual machine runs..."}}
```

At most **20 guest questions per IP per hour** (`429`: *"You've reached the limit for guests. Log in or sign up for free to keep chatting."*).

---

## GET `/chat/attachments/:id?key=<key>`

Returns a saved file itself (not JSON), with its original `Content-Type`. The frontend uses this URL in `<img src>` for images and as a link for PDFs.

An `<img>` cannot send the login token, so each file has its own random `key` (22 characters) instead: it comes with the file's info in messages, the Images gallery and shared links (`{ "id": 3, "name": "error.png", "mimeType": "image/png", "key": "..." }`). Without the right key the answer is `404 Attachment not found.`, so nobody can open files by trying ids.

---

## GET `/chat/images`

Lists the **images** attached in the user's chats (PDFs are left out), newest first, at most 200. The sidebar's **Images** page shows them as a gallery; clicking one opens its chat. Only file information is returned: each image itself is loaded from `GET /chat/attachments/:id?key=<key>`.

### Response `200 OK`

```json
{
  "success": true,
  "data": {
    "images": [
      {
        "id": 3,
        "name": "error.png",
        "mimeType": "image/png",
        "key": "q3Vh0xLr8mK2pYtB1sWcZa",
        "createdAt": "2026-12-19T16:30:46.000Z",
        "chatId": 11,
        "chatTitle": "What does this error mean?"
      }
    ]
  }
}
```

---

## POST `/chat/chats/:id/regenerate`

**Regenerate** under the last answer. Asks the AI again for the last answer of the shown version. The new answer is added as another **version** of it ("< 2/2 >"); the old one is kept. The same question, its attached files, the chat's app and the earlier messages are used. Optional body: `{ "model": "lite" }`.

```json
{
  "success": true,
  "data": {
    "assistantConversation": { "id": 80, "role": "assistant", "content": "..." },
    "conversations": [ "... the chat's messages, now showing the new answer ..." ]
  }
}
```

Errors: `400` for an invalid id or model, or when the chat has no answer yet; `404` when the chat does not exist; `502` when the AI is not available (nothing changes).

---

## POST `/chat/chats/:id/versions`

The "< 2/3 >" arrows. Body: `{ "messageId": 12 }`, any message of this chat (usually a `previousId` / `nextId` from `versions`). The chat then shows that message and what was written after it (the newest reply at each step), and remembers this choice. Returns `{ "conversations": [...] }`, the same as GET.

Errors: `400` for an invalid id or messageId; `404` when the chat or the message does not exist.

---

## GET `/chat/models`

The models for the header picker. Both model names come from `.env` (`GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL`).

```json
{
  "success": true,
  "data": {
    "models": [
      { "id": "flash", "name": "Gemini Flash", "description": "Great for most questions", "model": "gemini-3.5-flash" },
      { "id": "lite", "name": "Gemini Flash-Lite", "description": "Fastest answers", "model": "gemini-3.5-flash-lite" }
    ]
  }
}
```

---

## GET `/chat/apps`

The ready-made helpers of the **Apps** page. Each app's rules for the AI stay on the server (`backend/services/apps.js`); only these fields are sent:

```json
{
  "success": true,
  "data": {
    "apps": [
      {
        "id": "sql-helper",
        "name": "SQL Helper",
        "description": "Writes and explains MySQL queries.",
        "icon": "database",
        "starter": "Describe the data you need, or paste a query"
      }
    ]
  }
}
```

Apps: Code Explainer, SQL Helper, Regex Builder, Commit Message Writer, Interview Coach, README Writer. The `codex` app (used by the Codex page) is not listed.

---

## Projects

Projects are folders that group chats (sidebar **Projects**). Chats inside a project are listed on the project's page instead of in Recents.

### GET `/chat/projects`

All projects, newest first, with their number of chats.

```json
{
  "success": true,
  "data": {
    "projects": [
      { "id": 3, "name": "Final year project", "created_at": "2026-12-19T16:41:28.000Z", "chat_count": 2 }
    ]
  }
}
```

### POST `/chat/projects` → `201 Created`

Body: `{ "name": "Final year project" }`. The name is required, is text, and is at most 100 characters. Returns `{ "project": { "id", "name", "chat_count": 0 } }`.

### PATCH `/chat/projects/:id`

Renames a project. Body: `{ "name": "New name" }`. Returns `{ "project": { "id", "name" } }`.

### DELETE `/chat/projects/:id`

Deletes the project **but keeps its chats**: they move back to Recents (in one database transaction). Returns `{ "success": true, "message": "Project deleted. Its chats were moved back to Recents." }`.

Errors for all project routes: `400` for an invalid id or name, `404` when the project does not exist.

To start a chat inside a project, send `projectId` with the first question (see `POST /chat/conversations`). To move an existing chat, use `PATCH /chat/chats/:id` with `projectId`.

---

## Errors

| Status | When                                   | `message`                                                          |
| ------ | -------------------------------------- | ------------------------------------------------------------------ |
| 400    | `question` missing                     | `Question is required.`                                            |
| 400    | `question` is not a string             | `Question must be text.`                                           |
| 400    | `question` is empty or only spaces     | `Question cannot be empty.`                                        |
| 400    | `question` longer than 10,000 characters | `Question is too long (maximum 10000 characters).`               |
| 400    | Request body is not valid JSON         | `Invalid JSON in request body.`                                    |
| 400    | `chatId` is not a positive whole number | `chatId must be a positive number.`                                |
| 404    | `chatId` does not exist                | `Chat not found.`                                                  |
| 400    | Too many files, wrong type, empty, invalid or over 5 MB | e.g. `a.exe: only PNG, JPEG, WebP images and PDF files are supported.` |
| 400    | `thinking` is not `true`/`false`       | `thinking must be true or false.`                                  |
| 401    | Not logged in, or the token is wrong, expired or logged out | `Please log in.`                       |
| 401    | Wrong email or password at login       | `Email or password is incorrect.`                                  |
| 409    | Sign-up with an email that has an account | `An account with this email already exists. Please log in.`     |
| 429    | Guest limit reached (20 questions per hour) | `You've reached the limit for guests. Log in or sign up for free to keep chatting.` |
| 429    | Too many failed logins / new accounts from one IP | `Too many failed logins. Please wait 15 minutes and try again.` |
| 404    | Chat or project of another user        | `Chat not found.` / `Project not found.`                           |
| 404    | Attachment id does not exist, or wrong/missing `key` | `Attachment not found.`                              |
| 413    | Request body larger than 25 MB         | `The request is too large. Attach smaller files.`                  |
| 404    | Unknown URL                            | `Route not found: <METHOD> <URL>`                                  |
| 502    | Gemini failed (main and fallback model) | `The AI service is not available right now. Please try again.`     |
| 500    | Database or other unexpected error     | `Something went wrong on the server. Please try again later.`      |

Example error response:

```json
{
  "success": false,
  "message": "Question cannot be empty."
}
```
