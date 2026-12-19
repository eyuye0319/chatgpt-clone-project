# ChatGPT Clone

Evangadi Education, Phase 4, Week 2 assignment.

The React frontend was provided by Evangadi Education. This project adds the backend: a Node.js/Express API that stores chat messages in MySQL and generates answers with the Google Gemini API. The assistant only answers programming, software engineering, computer science and IT questions.

![Architecture](Architecture.png)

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
│   ├── routes/chatRoutes.js           # /api/chat routes
│   ├── controllers/chatController.js  # Request handling and validation
│   ├── models/conversationModel.js    # All SQL queries
│   ├── services/geminiService.js      # Gemini API calls + system instruction
│   ├── middleware/errorHandler.js     # 404 and error responses
│   ├── db/schema.sql                  # Database and table definition
│   ├── db/clear-conversations.sql     # Empties the chat history
│   ├── postman/                       # Postman collection with tests
│   ├── scripts/test-api.sh            # Automated smoke tests
│   └── .env.example                   # Template for environment variables
├── docs/                              # API, AI integration and testing docs
└── frontend/                          # React app (provided by Evangadi)
```

## API endpoints

| Method | Endpoint                   | Description                                |
| ------ | -------------------------- | ------------------------------------------ |
| GET    | `/api/chat/conversations`  | Get all saved messages                     |
| POST   | `/api/chat/conversations`  | Send `{ "question": "..." }`, get AI reply |

Full request/response examples and error codes: [docs/API.md](docs/API.md)

## Getting started

### 1. Database

```bash
mysql -u root -p < backend/db/schema.sql
```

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

See [docs/TESTING.md](docs/TESTING.md) for the Postman collection and full test cases.

## Progress

- [x] Initial backend setup (Express server)
- [x] Database setup (MySQL `conversations` table)
- [x] Folder structure and server refactoring (routes, controllers, error handling)
- [x] POST API with Gemini integration ([how it works](docs/AI_INTEGRATION.md))
- [x] GET API for saved conversations ([API reference](docs/API.md))
- [x] Frontend connected to the backend ([test results](docs/TESTING.md#frontend-integration-2026-12-19))
