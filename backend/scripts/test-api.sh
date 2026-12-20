#!/usr/bin/env bash
# Smoke tests for the chat API.
# Usage: start the server (npm run dev), then run: npm run test:api

BASE_URL="${BASE_URL:-http://localhost:3777}"
FAILED=0

# Each run is a new "browser": its own X-Client-Id, so it starts with no
# chats and never touches the chats you see in the app.
CLIENT_ID="test-$(date +%s)-$RANDOM-browser-a"
OTHER_ID="test-$(date +%s)-$RANDOM-browser-b"
AS="$CLIENT_ID" # the browser a request is sent as; AS="" sends no header

# curl with the X-Client-Id header of $AS
curl_as() {
  if [ -n "$AS" ]; then
    curl -H "X-Client-Id: $AS" "$@"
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

# ---- Private chats: each browser sees only its own ----

AS="" check "GET chats without X-Client-Id" 400 \
  "$BASE_URL/api/chat/chats"

AS="bad id!" check "GET chats with invalid X-Client-Id" 400 \
  "$BASE_URL/api/chat/chats"

AS="" check "GET apps needs no X-Client-Id" 200 \
  "$BASE_URL/api/chat/apps"

# Browser A asks a question with a small image (a 1x1 PNG)
PNG="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg=="
CHAT_JSON=$(curl_as -s -m 100 -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d "{\"question\":\"What color is this image? One short sentence.\",\"attachments\":[{\"name\":\"dot.png\",\"mimeType\":\"image/png\",\"data\":\"$PNG\"}]}")
CHAT_ID=$(echo "$CHAT_JSON" | grep -o '"chat":{"id":[0-9]*' | grep -o '[0-9]*$')
FILE_ID=$(echo "$CHAT_JSON" | grep -o '"attachments":\[{"id":[0-9]*' | grep -o '[0-9]*$')
FILE_KEY=$(echo "$CHAT_JSON" | grep -o '"key":"[A-Za-z0-9_-]*"' | head -1 | cut -d'"' -f4)

if [ -n "$CHAT_ID" ] && [ -n "$FILE_ID" ] && [ -n "$FILE_KEY" ]; then
  echo "PASS  Browser A created chat $CHAT_ID with file $FILE_ID"
else
  echo "FAIL  Browser A could not create a chat with a file"
  FAILED=1
fi

check_body "Browser A sees its chat" "\"id\":$CHAT_ID," \
  "$BASE_URL/api/chat/chats"

AS="$OTHER_ID" check_body "Browser B sees no chats" '"chats":\[\]' \
  "$BASE_URL/api/chat/chats"

AS="$OTHER_ID" check "Browser B cannot read A's chat" 404 \
  "$BASE_URL/api/chat/conversations?chatId=$CHAT_ID"

AS="$OTHER_ID" check "Browser B cannot rename A's chat" 404 \
  -X PATCH "$BASE_URL/api/chat/chats/$CHAT_ID" \
  -H "Content-Type: application/json" \
  -d '{"title":"Hacked"}'

AS="$OTHER_ID" check "Browser B cannot continue A's chat" 404 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d "{\"question\":\"Hi\",\"chatId\":$CHAT_ID}"

AS="$OTHER_ID" check "Browser B cannot share A's chat" 404 \
  -X POST "$BASE_URL/api/chat/chats/$CHAT_ID/share"

AS="$OTHER_ID" check "Browser B cannot delete A's chat" 404 \
  -X DELETE "$BASE_URL/api/chat/chats/$CHAT_ID"

AS="$OTHER_ID" check_body "Browser B's search does not find A's chat" '"chats":\[\]' \
  "$BASE_URL/api/chat/chats?search=color"

AS="$OTHER_ID" check_body "Browser B's gallery is empty" '"images":\[\]' \
  "$BASE_URL/api/chat/images"

check_body "Browser A's gallery has the image" "\"id\":$FILE_ID," \
  "$BASE_URL/api/chat/images"

AS="" check "File without its key" 404 \
  "$BASE_URL/api/chat/attachments/$FILE_ID"

AS="" check "File with a wrong key" 404 \
  "$BASE_URL/api/chat/attachments/$FILE_ID?key=AAAAAAAAAAAAAAAAAAAAAA"

AS="" check "File with its key (no X-Client-Id needed)" 200 \
  "$BASE_URL/api/chat/attachments/$FILE_ID?key=$FILE_KEY"

# Projects
PROJECT_ID=$(curl_as -s -X POST "$BASE_URL/api/chat/projects" \
  -H "Content-Type: application/json" \
  -d '{"name":"Private project"}' | grep -o '"id":[0-9]*' | head -1 | grep -o '[0-9]*$')

AS="$OTHER_ID" check_body "Browser B sees no projects" '"projects":\[\]' \
  "$BASE_URL/api/chat/projects"

AS="$OTHER_ID" check "Browser B cannot rename A's project" 404 \
  -X PATCH "$BASE_URL/api/chat/projects/$PROJECT_ID" \
  -H "Content-Type: application/json" \
  -d '{"name":"Hacked"}'

AS="$OTHER_ID" check "Browser B cannot start a chat in A's project" 404 \
  -X POST "$BASE_URL/api/chat/conversations" \
  -H "Content-Type: application/json" \
  -d "{\"question\":\"Hi\",\"projectId\":$PROJECT_ID}"

AS="$OTHER_ID" check "Browser B cannot delete A's project" 404 \
  -X DELETE "$BASE_URL/api/chat/projects/$PROJECT_ID"

# Shared link: readable by anyone, with its files
SHARE_TOKEN=$(curl_as -s -X POST "$BASE_URL/api/chat/chats/$CHAT_ID/share" | grep -o '"shareToken":"[^"]*"' | cut -d'"' -f4)

AS="" check_body "Anyone can open A's shared link, with the file key" "\"key\":\"$FILE_KEY\"" \
  "$BASE_URL/api/chat/share/$SHARE_TOKEN"

# Clean up browser A's test data
check "Browser A deletes its project" 200 \
  -X DELETE "$BASE_URL/api/chat/projects/$PROJECT_ID"

check "Browser A deletes its chat" 200 \
  -X DELETE "$BASE_URL/api/chat/chats/$CHAT_ID"

# The other checks above also made chats as this test browser: delete them,
# so a test run leaves nothing behind
for id in $(curl_as -s "$BASE_URL/api/chat/chats" | grep -o '"id":[0-9]*' | grep -o '[0-9]*'); do
  curl_as -s -o /dev/null -X DELETE "$BASE_URL/api/chat/chats/$id"
done

exit $FAILED
