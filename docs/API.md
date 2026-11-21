# API Reference

Base URL: `http://localhost:3777/api`

All responses are JSON and include a `success` field. Errors also include a `message` field, which the frontend shows in the chat.

---

## GET `/chat/conversations`

Returns every saved message, oldest first. The frontend calls this when the page loads to show previous conversations.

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
  "question": "What is a closure in JavaScript?"
}
```

| Field      | Type   | Rules                                  |
| ---------- | ------ | -------------------------------------- |
| `question` | string | Required, not empty, max 4000 characters |

### Response `201 Created`

```json
{
  "success": true,
  "data": {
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

Off-topic questions also return `201`; the assistant's `content` is the polite rejection message.

---

## Errors

| Status | When                                   | `message`                                                          |
| ------ | -------------------------------------- | ------------------------------------------------------------------ |
| 400    | `question` missing                     | `Question is required.`                                            |
| 400    | `question` is not a string             | `Question must be text.`                                           |
| 400    | `question` is empty or only spaces     | `Question cannot be empty.`                                        |
| 400    | `question` longer than 4000 characters | `Question is too long (maximum 4000 characters).`                  |
| 400    | Request body is not valid JSON         | `Invalid JSON in request body.`                                    |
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
