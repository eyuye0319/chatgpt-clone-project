# ChatGPT Clone

Evangadi Education, Phase 4, Week 2 assignment.

The React frontend was provided by Evangadi Education. This project adds the backend: a Node.js/Express API that stores chat messages in MySQL and generates answers with the Google Gemini API. The assistant only answers programming, software engineering, computer science and IT questions.

**Live demo:** https://chatgpt-clone-evangadi.vercel.app

| Part | Hosted on | Address |
| --- | --- | --- |
| Frontend (React) | Vercel | https://chatgpt-clone-evangadi.vercel.app |
| Backend (Express API) | Render | https://chatgpt-clone-evangadi-api.onrender.com |
| Database (MySQL compatible) | TiDB Cloud | private |

The backend runs on Render's free plan, which sleeps after 15 minutes without visits: the first question after a break can take up to a minute.

## Screenshots

**A chat:** answers stream in word by word, with highlighted code and a Copy button.

![A chat with a JavaScript debounce function and its explanation, in the dark theme](docs/screenshots/chat.png)

**No login needed:** anyone can ask right away. Log in and Sign up for free are at the top right.

![A guest chat comparing let, const and var in a table, with Log in and Sign up for free buttons at the top right](docs/screenshots/guest.png)

**Sign up** to save chats. The chat you had as a guest is saved into the new account.

![The Create an account window over the chat, with the note "Your current chat will be saved to your account."](docs/screenshots/sign-up.png)

**Settings:** log out, change the password, delete the account, theme and archived chats.

![The Settings window with the account, Change password form, Delete account, theme and archived chats](docs/screenshots/settings.png)

**New chat:** the greeting and input box in the middle, like ChatGPT.

![A new chat with "What's on your mind today?" and the input box in the middle](docs/screenshots/new-chat.png)

**Light theme** (Settings → Theme):

![The same chat in the light theme](docs/screenshots/chat-light.png)

**Share a chat** as a read-only link:

![The Share dialog with a Create link button](docs/screenshots/share.png)

## Architecture

![Architecture](Architecture.png)

## Features

- **No login needed to chat:** like ChatGPT, the app opens straight on the chat. Guests can ask anything (also with files, Think, Deep research, Apps and Codex), but nothing is saved to an account: the chat stays in the browser tab (also after a reload) and is **saved into the account right after logging in or signing up** (text only, not files). **Log in** / **Sign up for free** (top right, or the box at the bottom of the sidebar) open the login window over the chat. Guests are limited to 20 questions per hour per IP.
- **Accounts:** sign up and log in with email and password, like ChatGPT, to save your chats. Each user only sees their own chats, projects and images, on any device and browser. Passwords are stored only as scrypt hashes, login tokens only as SHA-256 hashes, and repeated wrong passwords are blocked for 15 minutes. **Settings → Log out** ends the login. **Forgot password?** emails a link (sent from your Gmail with [EmailJS](https://www.emailjs.com/), or with [Brevo](https://www.brevo.com/)) that works once, for 30 minutes; setting a new password logs out every other device. **Settings → Change password** (needs the current one; other devices are logged out) and **Settings → Delete account** (needs the password; deletes the account with all its chats, files and projects). Shared links still work for anyone, and each file has its own secret key in its address ([details](docs/API.md#accounts-and-logging-in)).
- **Works on phones:** on a small screen the sidebar opens over the chat (tap outside to close), and wide tables and code scroll sideways.
- Ask programming, software engineering, computer science and IT questions; answers are rendered as Markdown with syntax-highlighted code.
- Off-topic questions get a polite rejection.
- Follow-up questions understand earlier messages in the same chat.
- **Multiple chats:** "New chat" starts a fresh conversation, and the sidebar's **Recents** list reopens earlier chats. Each chat is titled after its first question.
- **Search chats** (magnifier at the top of the sidebar, or **Ctrl+K**): finds chats by title or by words in their messages.
- **Images:** a gallery of every image attached in your chats; click one to open its chat.
- **Projects:** folders for chats. Create a project, start a chat inside it, or move chats in and out with **"..." → Move to project**. Deleting a project keeps its chats.
- **Deep research** (sidebar or + menu): the next answer is a long, structured report with a summary, comparison table, examples and recommendations. It uses the AI's own knowledge, because web search is not in the Gemini free tier.
- **Apps:** ready-made helpers (Code Explainer, SQL Helper, Regex Builder, Commit Message Writer, Interview Coach, README Writer). Picking one starts a chat where the AI acts as that helper.
- **Codex:** paste code, choose the language, then **Explain**, **Find bugs**, **Improve** or **Write tests**. The answer opens in a new chat; the code is never run.
- Tables in answers are shown as real tables.
- **Model picker** in the header: Gemini Flash (best answers) or Gemini Flash-Lite (fastest). The choice is remembered.
- **Answers appear word by word** (streaming), like ChatGPT. The **■ Stop** button ends an answer early; the part already written is kept.
- **Share a chat:** the **Share** button (header or "..." menu) creates a read-only link, like ChatGPT. The link shows the chat as it was when shared; **Update link** adds newer messages and **Delete link** turns it off.
- **Archive chats:** "..." → **Archive** hides a chat from Recents. Settings lists archived chats to open, unarchive or delete them.
- **ChatGPT-style layout:** black dark theme, a new chat shows the greeting with the input box in the middle, and the sidebar keeps its top (name, search, close) and the profile row in place while the list scrolls.
- **Settings** (click **Guest** at the bottom of the sidebar): **Theme** (System, Dark or Light) and **Archived chats**.
- **Versions ("< 2/3 >"):** Regenerate and Edit keep the old version. The arrows under a message switch between its versions, together with everything that followed, like ChatGPT.
- **Edit a sent question:** hover your message and click the pencil, change the text, then **Send** (or Enter; Escape cancels). The new question gets a fresh answer; the old one stays available as version 1.
- **Under each answer:** Copy, Read aloud (the browser speaks the answer) and, on the last answer, **Regenerate**. Code blocks have their own **Copy** button.
- **Multi-line input:** Enter sends, Shift+Enter starts a new line, and the box grows with the text.
- **Voice typing:** the microphone button writes what you say into the box (Chrome and Edge).
- **Hide the sidebar** with the panel button at the top left; the choice is remembered.
- **Rename and delete chats** from the **"..."** menu next to each chat, like ChatGPT. Deleting asks first and also removes the chat's messages and files.
- **"+" menu like ChatGPT:**
  - **Add photos & files:** attach up to 3 images (PNG, JPEG, WebP) or PDFs, for example a screenshot of an error, and ask about them.
  - **Thinking:** the model thinks longer before answering, for harder questions. Also the **Think** button in the input box.
  - **Deep research:** a long, structured report (see above).
  - *Create image* and *Web search* are shown disabled: they are not included in the Gemini free tier.

  ![The + menu with Add photos & files, Thinking, and the disabled Create image and Web search items](docs/screenshots/plus-menu.png)

- All chats and messages are saved in MySQL.

## Tech stack

| Layer    | Technology                     |
| -------- | ------------------------------ |
| Frontend | React + Vite (Evangadi)        |
| Backend  | Node.js, Express               |
| Database | MySQL (mysql2)                 |
| AI       | Google Gemini API (free tier)  |
| Config   | dotenv                         |

## Project structure

```
chatgpt-clone/
├── backend/
│   ├── app.js                         # Server entry point
│   ├── config/db.js                   # MySQL connection pool
│   ├── config/dbOptions.js            # DB settings from .env (incl. SSL)
│   ├── routes/chatRoutes.js           # /api/chat routes
│   ├── controllers/chatController.js  # Request handling and validation
│   ├── controllers/projectController.js # Projects: create, rename, delete
│   ├── models/chatModel.js            # SQL for the chats table
│   ├── models/attachmentModel.js      # SQL for attached files
│   ├── models/projectModel.js         # SQL for the projects table
│   ├── utils/attachments.js           # Checks attached files
│   ├── models/conversationModel.js    # SQL for the messages table
│   ├── services/geminiService.js      # Gemini API calls + system instruction
│   ├── services/apps.js               # Apps and Codex: their rules for the AI
│   ├── middleware/errorHandler.js     # 404 and error responses
│   ├── middleware/auth.js             # Login check: who is asking (Bearer token)
│   ├── middleware/rateLimit.js        # Blocks repeated wrong passwords
│   ├── controllers/authController.js  # Sign up, log in, log out
│   ├── utils/passwords.js             # scrypt password hashing
│   ├── db/schema.sql                  # Database and table definitions
│   ├── db/setupSchema.js              # Adds missing tables/columns when the server starts
│   ├── db/migrations/                 # Upgrades for existing databases
│   ├── db/clear-conversations.sql     # Deletes all chats, messages and projects
│   ├── postman/                       # Postman collection with tests
│   ├── scripts/test-api.sh            # Automated smoke tests
│   ├── scripts/setup-db.js            # npm run db:setup: creates the tables
│   └── .env.example                   # Template for environment variables
├── docs/                              # API, AI integration, testing and deploy docs
└── frontend/                          # React app (provided by Evangadi)
    ├── src/api/chatApi.js             # All HTTP calls to the backend
    └── vercel.json                    # Vercel: send every path to the React app
```

## API endpoints

| Method | Endpoint                   | Description                                |
| ------ | -------------------------- | ------------------------------------------ |
| POST   | `/api/auth/signup`         | Create an account: `{ "name", "email", "password" }` → `{ user, token }` |
| POST   | `/api/auth/login`          | Log in: `{ "email", "password" }` → `{ user, token }` |
| GET    | `/api/auth/me`             | The logged-in user                         |
| POST   | `/api/chat/guest/stream`   | Ask without logging in (nothing is saved): `{ "question", "history": [{ "role", "content" }] }` |
| POST   | `/api/auth/logout`         | End the login (the token stops working)    |
| POST   | `/api/auth/change-password` | Change the password: `{ "currentPassword", "newPassword" }` |
| DELETE | `/api/auth/account`        | Delete the account and all its data: `{ "password" }` |
| POST   | `/api/chat/chats/import`   | Save the chat made as a guest: `{ "messages": [{ "role", "content" }], "appId" }` |
| POST   | `/api/auth/forgot-password` | Email a link to reset the password: `{ "email" }` |
| POST   | `/api/auth/reset-password` | Set a new password with the emailed link: `{ "token", "password" }` → `{ user, token }` |
| GET    | `/api/chat/chats?search=docker` | List chats, most recent first (`search` is optional; `?archived=true` lists archived chats) |
| PATCH  | `/api/chat/chats/:id`      | Rename, move and/or archive a chat: `{ "title": "...", "projectId": 3, "archived": true }` |
| POST   | `/api/chat/chats/:id/share` | Create or update the chat's shared link |
| DELETE | `/api/chat/chats/:id/share` | Delete the shared link |
| GET    | `/api/chat/share/:token`   | Read a shared chat (read-only page) |
| DELETE | `/api/chat/chats/:id`      | Delete a chat with its messages and files  |
| GET    | `/api/chat/images`         | List attached images for the gallery       |
| GET    | `/api/chat/apps`           | List the Apps (ready-made helpers)         |
| GET    | `/api/chat/models`         | List the models for the header picker      |
| POST   | `/api/chat/chats/:id/regenerate` | Add a new version of the last answer |
| POST   | `/api/chat/chats/:id/versions` | Show another version: `{ "messageId": 12 }` |
| GET    | `/api/chat/projects`       | List projects                              |
| POST   | `/api/chat/projects`       | Create a project: `{ "name": "..." }`      |
| PATCH  | `/api/chat/projects/:id`   | Rename a project                           |
| DELETE | `/api/chat/projects/:id`   | Delete a project (its chats are kept)      |
| GET    | `/api/chat/conversations?chatId=2` | Get the messages of one chat       |
| POST   | `/api/chat/conversations`  | Send `{ "question": "...", "chatId": 2 }`, get AI reply (no `chatId` = new chat) |
| POST   | `/api/chat/conversations/stream` | Same body; the answer arrives piece by piece (used by the app) |

All `/api/chat` endpoints except shared links, files, apps and models need `Authorization: Bearer <token>`.

Full request/response examples and error codes: [docs/API.md](docs/API.md)

## Getting started

### 1. Database

```bash
mysql -u root -p < backend/db/schema.sql
```

**Upgrading an older database?** Run each migration once, in order. Nothing is deleted: `001` moves existing messages into a chat called "Earlier conversation", `002` adds the table for attached files, `003` adds projects, `004` remembers which app a chat uses, `005` adds message versions (existing chats keep all their messages), and `006` adds archived chats and shared links. `007` (private chats per browser) `008` (accounts) and `009` (password reset links) are applied by the backend itself when it starts; chats saved before `007` have no owner, so nobody sees them any more.

```bash
mysql -u root -p < backend/db/migrations/001_add_chats.sql
mysql -u root -p < backend/db/migrations/002_add_attachments.sql
mysql -u root -p < backend/db/migrations/003_add_projects.sql
mysql -u root -p < backend/db/migrations/004_add_chat_app.sql
mysql -u root -p < backend/db/migrations/005_add_message_versions.sql
mysql -u root -p < backend/db/migrations/006_add_archive_and_share.sql
```

In Git Bash, put `winpty` in front of `mysql` if the password prompt does not appear.

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env   # then fill in your MySQL password and Gemini API key
npm run dev            # runs on http://localhost:3777
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev            # runs on http://localhost:5173
```

## Testing

With the backend running:

```bash
cd backend
npm run test:api
```

The tests sign up new test accounts (random emails), so they never touch your own chats. They check sign-up and login rules, that one user can't see or change the other's chats, projects and files, password changes, saving a guest chat, deleting an account, and that logging out ends the login. At the end they delete their test accounts, so a test run leaves nothing behind.

See [docs/TESTING.md](docs/TESTING.md) for the Postman collection and full test cases.

## Deployment

- **Frontend:** Vercel, https://chatgpt-clone-evangadi.vercel.app (Root Directory `frontend`, env `VITE_API_URL`)
- **Backend:** Render, https://chatgpt-clone-evangadi-api.onrender.com (Root Directory `backend`, env from `backend/.env.example`)
- **Database:** TiDB Cloud Starter (free, MySQL compatible), tables created with `npm run db:setup`

All three are on free plans. Every push to `main` redeploys the frontend and backend. Step by step: [docs/DEPLOY.md](docs/DEPLOY.md)

## Progress

- [x] Initial backend setup (Express server)
- [x] Database setup (MySQL `conversations` table)
- [x] Folder structure and server refactoring (routes, controllers, error handling)
- [x] POST API with Gemini integration ([how it works](docs/AI_INTEGRATION.md))
- [x] GET API for saved conversations ([API reference](docs/API.md))
- [x] Frontend connected to the backend ([test results](docs/TESTING.md#frontend-integration-2026-12-19))
