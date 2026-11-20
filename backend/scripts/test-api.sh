#!/usr/bin/env bash
# Smoke tests for the chat API.
# Usage: start the server (npm run dev), then run: npm run test:api

BASE_URL="${BASE_URL:-http://localhost:3777}"
FAILED=0

check() {
  local name="$1" expected="$2"; shift 2
  local status
  # -m 100: the AI can take a while to answer
  status=$(curl -s -m 100 -o /dev/null -w "%{http_code}" "$@")
  if [ "$status" = "$expected" ]; then
    echo "PASS  $name ($status)"
  else
    echo "FAIL  $name (expected $expected, got $status)"
    FAILED=1
  fi
}

check "GET conversations" 200 \
  "$BASE_URL/api/chat/conversations"

check "POST question" 201 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d '{"question":"What is a closure in JavaScript?"}'

check "POST invalid JSON" 400 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d '{"question": "broken'

check "POST missing question" 400 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d '{}'

check "POST empty question" 400 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d '{"question":"   "}'

check "POST non-text question" 400 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d '{"question":123}'

check "Unknown route" 404 \
  "$BASE_URL/api/hello"

exit $FAILED
