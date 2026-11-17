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
