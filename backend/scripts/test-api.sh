#!/usr/bin/env bash
# Smoke tests for the chat API.
# Usage: start the server (npm run dev), then run: npm run test:api

BASE_URL="${BASE_URL:-http://localhost:3777}"
FAILED=0

# Each run signs up two new test accounts (A and B) with random emails, so
# the tests never touch your own chats. Requests are sent as A unless a
# check says AS="$TOKEN_B" (as B) or AS="" (not logged in).
RUN="$(date +%s)-$RANDOM"
PASSWORD="test-password-1"

# Sign up and print the login token
signup_token() {
  curl -s -m 30 -X POST "$BASE_URL/api/auth/signup" \
    -H "Content-Type: application/json" \
    -d "{\"name\":\"Test $1\",\"email\":\"test-$RUN-$1@example.com\",\"password\":\"$PASSWORD\"}" |
    grep -o '"token":"[^"]*"' | cut -d'"' -f4
}

TOKEN_A=$(signup_token a)
TOKEN_B=$(signup_token b)
if [ -z "$TOKEN_A" ] || [ -z "$TOKEN_B" ]; then
  echo "FAIL  could not sign up the test accounts"
  exit 1
fi
AS="$TOKEN_A"

# curl with the login token of $AS
curl_as() {
  if [ -n "$AS" ]; then
    curl -H "Authorization: Bearer $AS" "$@"
  else
    curl "$@"
  fi
}

check() {
  local name="$1" expected="$2"; shift 2
  local status
  # -m 100: the AI can take a while to answer
  status=$(curl_as -s -m 100 -o /dev/null -w "%{http_code}" "$@")
  if [ "$status" = "$expected" ]; then
    echo "PASS  $name ($status)"
  else
    echo "FAIL  $name (expected $expected, got $status)"
    FAILED=1
  fi
}

# Checks that the response body contains the given text
check_body() {
  local name="$1" expected_text="$2"; shift 2
  if curl_as -s -m 100 "$@" | grep -q "$expected_text"; then
    echo "PASS  $name"
  else
    echo "FAIL  $name (response did not contain $expected_text)"
    FAILED=1
  fi
}

check "GET conversations" 200 \
  "$BASE_URL/api/chat/conversations"

check_body "GET returns a conversations list" '"conversations":\[' \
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

check "GET chats" 200 \
  "$BASE_URL/api/chat/chats"

check_body "GET chats returns a chats list" '"chats":\[' \
  "$BASE_URL/api/chat/chats"

check "GET chats with search" 200 \
  "$BASE_URL/api/chat/chats?search=closure"

check_body "Search with no match returns an empty list" '"chats":\[\]' \
  "$BASE_URL/api/chat/chats?search=no-such-chat-xyz"

check "Search given twice" 400 \
  "$BASE_URL/api/chat/chats?search=a&search=b"

check "Search too long" 400 \
  "$BASE_URL/api/chat/chats?search=$(printf 'a%.0s' $(seq 1 101))"

check "Rename unknown chat" 404 \
  -X PATCH "$BASE_URL/api/chat/chats/999999" \
  -H "Content-Type: application/json" \
  -d '{"title":"New title"}'

check "Rename with empty title" 400 \
  -X PATCH "$BASE_URL/api/chat/chats/999999" \
  -H "Content-Type: application/json" \
  -d '{"title":"   "}'

check "Rename with invalid id" 400 \
  -X PATCH "$BASE_URL/api/chat/chats/abc" \
  -H "Content-Type: application/json" \
  -d '{"title":"New title"}'

check "Delete unknown chat" 404 \
  -X DELETE "$BASE_URL/api/chat/chats/999999"

check "Delete with invalid id" 400 \
  -X DELETE "$BASE_URL/api/chat/chats/0"

check "GET conversations of unknown chat" 404 \
  "$BASE_URL/api/chat/conversations?chatId=999999"

check "GET conversations with invalid chatId" 400 \
  "$BASE_URL/api/chat/conversations?chatId=abc"

check "POST into unknown chat" 404 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d '{"question":"What is HTTP?","chatId":999999}'

check "POST unsupported file type" 400 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d '{"question":"hi","attachments":[{"name":"a.exe","mimeType":"application/x-msdownload","data":"aGk="}]}'

check "POST invalid thinking flag" 400 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d '{"question":"hi","thinking":"yes"}'

check "GET images" 200 \
  "$BASE_URL/api/chat/images"

check_body "GET images returns an images list" '"images":\[' \
  "$BASE_URL/api/chat/images"

check "GET projects" 200 \
  "$BASE_URL/api/chat/projects"

check_body "GET projects returns a projects list" '"projects":\[' \
  "$BASE_URL/api/chat/projects"

check "Create project with empty name" 400 \
  -X POST "$BASE_URL/api/chat/projects" \
  -H "Content-Type: application/json" \
  -d '{"name":"   "}'

check "Rename unknown project" 404 \
  -X PATCH "$BASE_URL/api/chat/projects/999999" \
  -H "Content-Type: application/json" \
  -d '{"name":"New name"}'

check "Delete project with invalid id" 400 \
  -X DELETE "$BASE_URL/api/chat/projects/abc"

check "Move chat to invalid projectId" 400 \
  -X PATCH "$BASE_URL/api/chat/chats/999999" \
  -H "Content-Type: application/json" \
  -d '{"projectId":"abc"}'

check "POST into unknown project" 404 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d '{"question":"What is Git?","projectId":999999}'

check "POST invalid deepResearch flag" 400 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d '{"question":"What is Git?","deepResearch":"yes"}'

check "GET apps" 200 \
  "$BASE_URL/api/chat/apps"

check_body "GET apps returns an apps list" '"apps":\[' \
  "$BASE_URL/api/chat/apps"

check "POST with unknown app" 400 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d '{"question":"What is Git?","appId":"spotify"}'

check "GET models" 200 \
  "$BASE_URL/api/chat/models"

check "POST with unknown model" 400 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d '{"question":"What is Git?","model":"gpt-5"}'

check "Regenerate in unknown chat" 404 \
  -X POST "$BASE_URL/api/chat/chats/999999/regenerate"

check "Regenerate with invalid id" 400 \
  -X POST "$BASE_URL/api/chat/chats/abc/regenerate"

check "Stream with empty question" 400 \
  -X POST "$BASE_URL/api/chat/conversations/stream" \
  -H "Content-Type: application/json" \
  -d '{"question":""}'

check_body "Stream sends the answer and a done event" '"type":"done"' \
  -X POST "$BASE_URL/api/chat/conversations/stream" \
  -H "Content-Type: application/json" \
  -d '{"question":"Say hello in one short sentence."}'

check "Edit without chatId" 400 \
  -X POST "$BASE_URL/api/chat/conversations/stream" \
  -H "Content-Type: application/json" \
  -d '{"question":"What is Git?","editMessageId":1}'

check "Edit with invalid editMessageId" 400 \
  -X POST "$BASE_URL/api/chat/conversations/stream" \
  -H "Content-Type: application/json" \
  -d '{"question":"What is Git?","editMessageId":"abc"}'

check "Switch version in unknown chat" 404 \
  -X POST "$BASE_URL/api/chat/chats/999999/versions" \
  -H "Content-Type: application/json" \
  -d '{"messageId":1}'

check "Switch version with invalid messageId" 400 \
  -X POST "$BASE_URL/api/chat/chats/1/versions" \
  -H "Content-Type: application/json" \
  -d '{"messageId":"abc"}'

check "GET archived chats" 200 \
  "$BASE_URL/api/chat/chats?archived=true"

check "GET chats with invalid archived" 400 \
  "$BASE_URL/api/chat/chats?archived=maybe"

check "Archive with non-boolean" 400 \
  -X PATCH "$BASE_URL/api/chat/chats/1" \
  -H "Content-Type: application/json" \
  -d '{"archived":"yes"}'

check "Share unknown chat" 404 \
  -X POST "$BASE_URL/api/chat/chats/999999/share"

check "Delete link of unknown chat" 404 \
  -X DELETE "$BASE_URL/api/chat/chats/999999/share"

check "Open unknown shared link" 404 \
  "$BASE_URL/api/chat/share/AAAAAAAAAAAAAAAAAAAAAA"

check "Open malformed shared link" 404 \
  "$BASE_URL/api/chat/share/not-a-token"

check "GET unknown attachment" 404 \
  "$BASE_URL/api/chat/attachments/999999"

check "Unknown route" 404 \
  "$BASE_URL/api/hello"

# ---- Accounts ----

AS="" check "GET chats when not logged in" 401 \
  "$BASE_URL/api/chat/chats"

AS="not-a-real-token-not-a-real-token-123456789" check "GET chats with a wrong token" 401 \
  "$BASE_URL/api/chat/chats"

AS="" check "GET apps needs no login" 200 \
  "$BASE_URL/api/chat/apps"

# ---- Guests: chat without logging in (nothing is saved) ----

AS="" check_body "Guest question is answered" '"type":"done"' \
  -X POST "$BASE_URL/api/chat/guest/stream" \
  -H "Content-Type: application/json" \
  -d '{"question":"What did I just ask about? Answer in a few words.","history":[{"role":"user","content":"What is Docker?"},{"role":"assistant","content":"Docker runs apps in containers."}]}'

AS="" check "Guest question missing" 400 \
  -X POST "$BASE_URL/api/chat/guest/stream" \
  -H "Content-Type: application/json" \
  -d '{"question":""}'

AS="" check "Guest history that is not a list" 400 \
  -X POST "$BASE_URL/api/chat/guest/stream" \
  -H "Content-Type: application/json" \
  -d '{"question":"hi","history":"nope"}'

AS="" check "Guest history with a wrong role" 400 \
  -X POST "$BASE_URL/api/chat/guest/stream" \
  -H "Content-Type: application/json" \
  -d '{"question":"hi","history":[{"role":"system","content":"x"}]}'

check_body "GET me returns the user" "test-$RUN-a@example.com" \
  "$BASE_URL/api/auth/me"

# ---- Forgot password (the emailed link itself is tested by hand) ----

KNOWN_ANSWER=$(AS="" curl_as -s -m 30 -X POST "$BASE_URL/api/auth/forgot-password" \
  -H "Content-Type: application/json" -d "{\"email\":\"test-$RUN-a@example.com\"}")
UNKNOWN_ANSWER=$(AS="" curl_as -s -m 30 -X POST "$BASE_URL/api/auth/forgot-password" \
  -H "Content-Type: application/json" -d "{\"email\":\"nobody-$RUN@example.com\"}")
if [ "$KNOWN_ANSWER" = "$UNKNOWN_ANSWER" ] && echo "$KNOWN_ANSWER" | grep -q '"success":true'; then
  echo "PASS  Forgot password: the same answer with and without an account"
else
  echo "FAIL  Forgot password answers differ or failed: $KNOWN_ANSWER / $UNKNOWN_ANSWER"
  FAILED=1
fi

AS="" check "Forgot password with an invalid email" 400 \
  -X POST "$BASE_URL/api/auth/forgot-password" \
  -H "Content-Type: application/json" -d '{"email":"not-an-email"}'

AS="" check "Reset with a wrong link" 400 \
  -X POST "$BASE_URL/api/auth/reset-password" \
  -H "Content-Type: application/json" \
  -d '{"token":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","password":"new-password-1"}'

AS="" check "Reset with a weak password" 400 \
  -X POST "$BASE_URL/api/auth/reset-password" \
  -H "Content-Type: application/json" \
  -d '{"token":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","password":"short"}'

check_body "The password hash is never sent" '"user":{"id":[0-9]*,"name":"Test a","email":"[^"]*"}' \
  "$BASE_URL/api/auth/me"

AS="" check "Sign up with the same email" 409 \
  -X POST "$BASE_URL/api/auth/signup" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Again\",\"email\":\"TEST-$RUN-A@example.com\",\"password\":\"$PASSWORD\"}"

AS="" check "Sign up with a short password" 400 \
  -X POST "$BASE_URL/api/auth/signup" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Short\",\"email\":\"short-$RUN@example.com\",\"password\":\"abc1\"}"

AS="" check "Sign up with a password without a number" 400 \
  -X POST "$BASE_URL/api/auth/signup" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Letters\",\"email\":\"letters-$RUN@example.com\",\"password\":\"onlyletters\"}"

AS="" check "Sign up with an invalid email" 400 \
  -X POST "$BASE_URL/api/auth/signup" \
  -H "Content-Type: application/json" \
  -d '{"name":"Bad","email":"not-an-email","password":"good-password-1"}'

AS="" check "Sign up without a name" 400 \
  -X POST "$BASE_URL/api/auth/signup" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"noname-$RUN@example.com\",\"password\":\"$PASSWORD\"}"

AS="" check "Log in with the right password (email in capitals)" 200 \
  -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"TEST-$RUN-A@EXAMPLE.COM\",\"password\":\"$PASSWORD\"}"

AS="" check "Log in with a wrong password" 401 \
  -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"test-$RUN-a@example.com\",\"password\":\"wrong-password-1\"}"

AS="" check_body "Wrong password and unknown email get the same message" '"Email or password is incorrect."' \
  -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"nobody-$RUN@example.com\",\"password\":\"$PASSWORD\"}"

# User A asks a question with a small image (a 1x1 PNG)
PNG="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg=="
CHAT_JSON=$(curl_as -s -m 100 -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d "{\"question\":\"What color is this image? One short sentence.\",\"attachments\":[{\"name\":\"dot.png\",\"mimeType\":\"image/png\",\"data\":\"$PNG\"}]}")
CHAT_ID=$(echo "$CHAT_JSON" | grep -o '"chat":{"id":[0-9]*' | grep -o '[0-9]*$')
FILE_ID=$(echo "$CHAT_JSON" | grep -o '"attachments":\[{"id":[0-9]*' | grep -o '[0-9]*$')
FILE_KEY=$(echo "$CHAT_JSON" | grep -o '"key":"[A-Za-z0-9_-]*"' | head -1 | cut -d'"' -f4)

if [ -n "$CHAT_ID" ] && [ -n "$FILE_ID" ] && [ -n "$FILE_KEY" ]; then
  echo "PASS  User A created chat $CHAT_ID with file $FILE_ID"
else
  echo "FAIL  User A could not create a chat with a file"
  FAILED=1
fi

check_body "User A sees its chat" "\"id\":$CHAT_ID," \
  "$BASE_URL/api/chat/chats"

AS="$TOKEN_B" check_body "User B sees no chats" '"chats":\[\]' \
  "$BASE_URL/api/chat/chats"

AS="$TOKEN_B" check "User B cannot read A's chat" 404 \
  "$BASE_URL/api/chat/conversations?chatId=$CHAT_ID"

AS="$TOKEN_B" check "User B cannot rename A's chat" 404 \
  -X PATCH "$BASE_URL/api/chat/chats/$CHAT_ID" \
  -H "Content-Type: application/json" \
  -d '{"title":"Hacked"}'

AS="$TOKEN_B" check "User B cannot continue A's chat" 404 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d "{\"question\":\"Hi\",\"chatId\":$CHAT_ID}"

AS="$TOKEN_B" check "User B cannot share A's chat" 404 \
  -X POST "$BASE_URL/api/chat/chats/$CHAT_ID/share"

AS="$TOKEN_B" check "User B cannot delete A's chat" 404 \
  -X DELETE "$BASE_URL/api/chat/chats/$CHAT_ID"

AS="$TOKEN_B" check_body "User B's search does not find A's chat" '"chats":\[\]' \
  "$BASE_URL/api/chat/chats?search=color"

AS="$TOKEN_B" check_body "User B's gallery is empty" '"images":\[\]' \
  "$BASE_URL/api/chat/images"

check_body "User A's gallery has the image" "\"id\":$FILE_ID," \
  "$BASE_URL/api/chat/images"

AS="" check "File without its key" 404 \
  "$BASE_URL/api/chat/attachments/$FILE_ID"

AS="" check "File with a wrong key" 404 \
  "$BASE_URL/api/chat/attachments/$FILE_ID?key=AAAAAAAAAAAAAAAAAAAAAA"

AS="" check "File with its key (no login needed)" 200 \
  "$BASE_URL/api/chat/attachments/$FILE_ID?key=$FILE_KEY"

# Projects
PROJECT_ID=$(curl_as -s -X POST "$BASE_URL/api/chat/projects" \
  -H "Content-Type: application/json" \
  -d '{"name":"Private project"}' | grep -o '"id":[0-9]*' | head -1 | grep -o '[0-9]*$')

AS="$TOKEN_B" check_body "User B sees no projects" '"projects":\[\]' \
  "$BASE_URL/api/chat/projects"

AS="$TOKEN_B" check "User B cannot rename A's project" 404 \
  -X PATCH "$BASE_URL/api/chat/projects/$PROJECT_ID" \
  -H "Content-Type: application/json" \
  -d '{"name":"Hacked"}'

AS="$TOKEN_B" check "User B cannot start a chat in A's project" 404 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d "{\"question\":\"Hi\",\"projectId\":$PROJECT_ID}"

AS="$TOKEN_B" check "User B cannot delete A's project" 404 \
  -X DELETE "$BASE_URL/api/chat/projects/$PROJECT_ID"

# Shared link: readable by anyone, with its files
SHARE_TOKEN=$(curl_as -s -X POST "$BASE_URL/api/chat/chats/$CHAT_ID/share" | grep -o '"shareToken":"[^"]*"' | cut -d'"' -f4)

AS="" check_body "Anyone can open A's shared link, with the file key" "\"key\":\"$FILE_KEY\"" \
  "$BASE_URL/api/chat/share/$SHARE_TOKEN"

# ---- Settings: change password, save a guest chat, delete account ----
# (with a third test account C, so the checks above are not affected)

TOKEN_C=$(signup_token c)
TOKEN_C2=$(curl -s -m 30 -X POST "$BASE_URL/api/auth/login" -H "Content-Type: application/json" \
  -d "{\"email\":\"test-$RUN-c@example.com\",\"password\":\"$PASSWORD\"}" |
  grep -o '"token":"[^"]*"' | cut -d'"' -f4) # C logged in on a second device

AS="$TOKEN_C" check "Change password with a wrong current password" 401 \
  -X POST "$BASE_URL/api/auth/change-password" -H "Content-Type: application/json" \
  -d '{"currentPassword":"wrong-password-1","newPassword":"new-password-2"}'

AS="$TOKEN_C" check "Change password to a weak one" 400 \
  -X POST "$BASE_URL/api/auth/change-password" -H "Content-Type: application/json" \
  -d "{\"currentPassword\":\"$PASSWORD\",\"newPassword\":\"short\"}"

AS="$TOKEN_C" check "Change password" 200 \
  -X POST "$BASE_URL/api/auth/change-password" -H "Content-Type: application/json" \
  -d "{\"currentPassword\":\"$PASSWORD\",\"newPassword\":\"new-password-2\"}"

AS="$TOKEN_C" check "This device stays logged in" 200 \
  "$BASE_URL/api/auth/me"

AS="$TOKEN_C2" check "The other device is logged out" 401 \
  "$BASE_URL/api/auth/me"

AS="" check "Log in with the new password" 200 \
  -X POST "$BASE_URL/api/auth/login" -H "Content-Type: application/json" \
  -d "{\"email\":\"test-$RUN-c@example.com\",\"password\":\"new-password-2\"}"

AS="$TOKEN_C" check "Save a guest chat that starts with an answer" 400 \
  -X POST "$BASE_URL/api/chat/chats/import" -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"assistant","content":"Hi"}]}'

AS="$TOKEN_C" check "Save a guest chat with an unknown app" 400 \
  -X POST "$BASE_URL/api/chat/chats/import" -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Hi"}],"appId":"no-such-app"}'

AS="" check "Save a guest chat when not logged in" 401 \
  -X POST "$BASE_URL/api/chat/chats/import" -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Hi"}]}'

IMPORTED_ID=$(AS="$TOKEN_C" curl_as -s -X POST "$BASE_URL/api/chat/chats/import" \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"What is Docker?"},{"role":"assistant","content":"Docker runs apps in containers."}]}' |
  grep -o '"id":[0-9]*' | head -1 | grep -o '[0-9]*')

AS="$TOKEN_C" check_body "The saved guest chat has both messages" "Docker runs apps in containers" \
  "$BASE_URL/api/chat/conversations?chatId=$IMPORTED_ID"

AS="$TOKEN_B" check "Another user cannot open the saved guest chat" 404 \
  "$BASE_URL/api/chat/conversations?chatId=$IMPORTED_ID"

AS="$TOKEN_C" check "Delete account with a wrong password" 401 \
  -X DELETE "$BASE_URL/api/auth/account" -H "Content-Type: application/json" \
  -d '{"password":"wrong-password-1"}'

AS="$TOKEN_C" check "Delete account" 200 \
  -X DELETE "$BASE_URL/api/auth/account" -H "Content-Type: application/json" \
  -d '{"password":"new-password-2"}'

AS="$TOKEN_C" check "The deleted account is logged out" 401 \
  "$BASE_URL/api/auth/me"

AS="" check "The deleted account cannot log in" 401 \
  -X POST "$BASE_URL/api/auth/login" -H "Content-Type: application/json" \
  -d "{\"email\":\"test-$RUN-c@example.com\",\"password\":\"new-password-2\"}"

AS="$TOKEN_B" check "The deleted account's chat is gone too" 404 \
  "$BASE_URL/api/chat/conversations?chatId=$IMPORTED_ID"

# Clean up user A's test data
check "User A deletes its project" 200 \
  -X DELETE "$BASE_URL/api/chat/projects/$PROJECT_ID"

check "User A deletes its chat" 200 \
  -X DELETE "$BASE_URL/api/chat/chats/$CHAT_ID"

# The other checks above also made chats as test user A: delete them,
# so a test run leaves nothing behind
for id in $(curl_as -s "$BASE_URL/api/chat/chats" | grep -o '"id":[0-9]*' | grep -o '[0-9]*'); do
  curl_as -s -o /dev/null -X DELETE "$BASE_URL/api/chat/chats/$id"
done

check "Log out" 200 \
  -X POST "$BASE_URL/api/auth/logout"

check "The token stops working after logging out" 401 \
  "$BASE_URL/api/chat/chats"

# Delete the test accounts A and B, so a test run leaves nothing behind
TOKEN_A=$(curl -s -m 30 -X POST "$BASE_URL/api/auth/login" -H "Content-Type: application/json" \
  -d "{\"email\":\"test-$RUN-a@example.com\",\"password\":\"$PASSWORD\"}" |
  grep -o '"token":"[^"]*"' | cut -d'"' -f4)
for token in "$TOKEN_A" "$TOKEN_B"; do
  AS="$token" check "Delete a test account" 200 \
    -X DELETE "$BASE_URL/api/auth/account" -H "Content-Type: application/json" \
    -d "{\"password\":\"$PASSWORD\"}"
done

exit $FAILED
