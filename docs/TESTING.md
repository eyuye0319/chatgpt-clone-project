# API Testing Guide

The server must be running before any test (`npm run dev` inside `backend/`).

## Option 1: Automated smoke tests

```bash
cd backend
npm run test:api
```

Each check prints `PASS` or `FAIL`. The script exits with code 1 if any check fails.

## Option 2: Postman

1. Open Postman and click **Import**.
2. Choose `backend/postman/chatgpt-clone.postman_collection.json`.
3. Open the **ChatGPT Clone API** collection and send each request.

## Test cases

| # | Request                                                       | Expected status | Expected response                          |
| - | ------------------------------------------------------------- | --------------- | ------------------------------------------ |
| 1 | `GET /api/chat/conversations`                                 | 200             | `success: true`                            |
| 2 | `POST /api/chat/conversations` with `{ "question": "..." }`   | 201             | `userConversation` + `assistantConversation` |
| 3 | `POST /api/chat/conversations` with broken JSON               | 400             | `"Invalid JSON in request body."`          |
| 4 | `GET /api/hello` (route that does not exist)                  | 404             | `"Route not found: GET /api/hello"`        |
| 5 | `POST` with `{}`                                              | 400             | `"Question is required."`                  |
| 6 | `POST` with `{ "question": "   " }`                           | 400             | `"Question cannot be empty."`              |
| 7 | `POST` with `{ "question": 123 }`                             | 400             | `"Question must be text."`                 |
| 8 | `POST` with an off-topic question                             | 201             | Polite rejection message                   |

## Test results

### Step 3: Folder structure and routing (2026-11-16)

Controllers return placeholder responses at this stage, so tests 1 and 2 only confirm that routing works.

| # | Test                 | Expected | Result  |
| - | -------------------- | -------- | ------- |
| 1 | GET conversations    | 200      | ✅ Pass |
| 2 | POST question        | 200      | ✅ Pass |
| 3 | POST invalid JSON    | 400      | ✅ Pass |
| 4 | Unknown route        | 404      | ✅ Pass |

Tested with Postman, curl and `npm run test:api`.

### Step 4: POST API with Gemini (2026-11-19)

| # | Question sent                                   | Expected                  | Result                                                   |
| - | ----------------------------------------------- | ------------------------- | -------------------------------------------------------- |
| 1 | "What is a closure in JavaScript?"              | 201, tech answer          | ✅ Markdown explanation with a JavaScript code example   |
| 2 | "Why is that useful?" (follow-up)               | 201, uses context         | ✅ Explained why **closures** are useful                 |
| 3 | "How does machine learning work?"               | 201, tech answer          | ✅ Answered                                              |
| 4 | "Tell me about football"                        | 201, polite rejection     | ✅ Exact rejection message                               |
| 5 | "What should I eat for dinner?"                 | 201, polite rejection     | ✅ Exact rejection message                               |
| 6 | `{}`                                            | 400                       | ✅ "Question is required."                               |
| 7 | `{ "question": "   " }`                         | 400                       | ✅ "Question cannot be empty."                           |
| 8 | `{ "question": 123 }`                           | 400                       | ✅ "Question must be text."                              |
| 9 | No request body                                 | 400                       | ✅ "Question is required."                               |

- Every successful question created one `user` row and one `assistant` row in MySQL. Rejected (400) requests created no rows.
- During testing, the main model returned "high demand" errors twice. The fallback model answered automatically both times.
- `npm run test:api`: 7/7 checks passed.

### Step 5: GET API (2026-11-20)

| # | Test                                                   | Expected                                   | Result |
| - | ------------------------------------------------------ | ------------------------------------------ | ------ |
| 1 | `GET /api/chat/conversations`                          | 200, `data.conversations` array            | ✅ 18 messages returned |
| 2 | Message order                                          | Oldest first (ascending `id`)              | ✅ Pass |
| 3 | Message fields                                         | `id`, `role`, `content`, `created_at`      | ✅ Pass |
| 4 | POST a question, then GET                              | New user + assistant messages at the end   | ✅ Pass |
| 5 | Database error (server pointed at a database without the table) | 500, safe message, real error only in terminal | ✅ Pass |

- After moving SQL into `models/conversationModel.js`, POST and GET were tested again and returned the same response shapes.
- `npm run test:api`: 8/8 checks passed (new check: GET body contains a `conversations` list).

### Frontend integration (2026-12-19)

Backend on `http://localhost:3777`, React app on `http://localhost:5173`.

| # | Test                                              | Expected                                              | Result |
| - | ------------------------------------------------- | ----------------------------------------------------- | ------ |
| 1 | Ask "what is react" in the browser                | Answer appears without refreshing, Markdown rendered  | ✅ Bold text and bullet lists rendered |
| 2 | Ask "what is hawi" (off-topic)                    | Polite rejection shown in the chat                    | ✅ Pass |
| 3 | Messages saved from the browser                   | New user + assistant rows in MySQL                    | ✅ Saved as messages 21–24 |
| 4 | Previous conversations after a refresh            | GET returns all saved messages                        | ✅ GET returns the browser messages |
| 5 | CORS preflight from `localhost:5173`              | Backend allows the React origin                       | ✅ 204 |
| 6 | Backend stopped, then ask a question              | "There was an error generating a response." in chat   | ⏳ To test |
