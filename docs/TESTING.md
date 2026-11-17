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
| 2 | `POST /api/chat/conversations` with `{ "question": "..." }`   | 200             | `success: true`                            |
| 3 | `POST /api/chat/conversations` with broken JSON               | 400             | `"Invalid JSON in request body."`          |
| 4 | `GET /api/hello` (route that does not exist)                  | 404             | `"Route not found: GET /api/hello"`        |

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
