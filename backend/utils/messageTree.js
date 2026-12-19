// Versions of messages ("< 2/3 >"), like ChatGPT.
//
// Every message stores parent_id: the message it follows. Regenerate adds a
// new answer with the same parent as the old answer, and Edit adds a new
// question with the same parent as the old question. So a chat is a tree, and
// the screen shows one path through it: from the chat's current (last)
// message back to its first question.
//
// All functions take the messages of ONE chat, oldest first, as loaded from
// the database ({ id, parent_id, role, content, ... }).

// The path from the first question to `lastId`, oldest first.
// If lastId is unknown (e.g. an old chat), the newest message is used.
const getPath = (messages, lastId) => {
  const byId = new Map(messages.map((message) => [message.id, message]));
  let message = byId.get(lastId) || messages[messages.length - 1];

  const path = [];
  while (message) {
    path.push(message);
    message = message.parent_id ? byId.get(message.parent_id) : undefined;
  }
  return path.reverse();
};

// Messages that follow the same message are versions of each other.
// Returns { parentKey: [ids, oldest first] } (first questions use key 0).
const groupVersions = (messages) => {
  const groups = {};
  for (const message of messages) {
    const key = message.parent_id || 0;
    (groups[key] ??= []).push(message.id);
  }
  return groups;
};

// Adds `versions` to the messages of the path that have more than one version:
// { current: 2, total: 3, previousId, nextId } for the "< 2/3 >" buttons.
const addVersionInfo = (path, messages) => {
  const groups = groupVersions(messages);
  return path.map((message) => {
    const ids = groups[message.parent_id || 0];
    if (ids.length < 2) return message;

    const index = ids.indexOf(message.id);
    return {
      ...message,
      versions: {
        current: index + 1,
        total: ids.length,
        previousId: ids[index - 1] ?? null,
        nextId: ids[index + 1] ?? null,
      },
    };
  });
};

// Switching to a version shows that message and what was written after it:
// follow the newest reply until the end of that branch. Returns the last id.
const findLastInBranch = (messages, startId) => {
  const groups = groupVersions(messages);
  let id = startId;
  while (groups[id]) {
    id = groups[id][groups[id].length - 1]; // the newest reply
  }
  return id;
};

module.exports = { getPath, addVersionInfo, findLastInBranch };
