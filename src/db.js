const path = require("path");
const Database = require("better-sqlite3");

const DB_PATH = path.join(__dirname, "..", "data.sqlite3");
const db = new Database(DB_PATH);

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL DEFAULT 'New conversation',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
  );
`);

function createConversation(id, title) {
  db.prepare(
    "INSERT INTO conversations (id, title) VALUES (?, ?)"
  ).run(id, title || "New conversation");
  return getConversation(id);
}

function listConversations() {
  return db
    .prepare(
      `SELECT c.id, c.title, c.created_at, c.updated_at,
              (SELECT content FROM messages m WHERE m.conversation_id = c.id
               ORDER BY m.id DESC LIMIT 1) AS last_message
       FROM conversations c
       ORDER BY c.updated_at DESC`
    )
    .all();
}

function getConversation(id) {
  const convo = db
    .prepare("SELECT * FROM conversations WHERE id = ?")
    .get(id);
  if (!convo) return null;
  const messages = db
    .prepare(
      "SELECT id, role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY id ASC"
    )
    .all(id);
  return { ...convo, messages };
}

function addMessage(conversationId, role, content) {
  const info = db
    .prepare(
      "INSERT INTO messages (conversation_id, role, content) VALUES (?, ?, ?)"
    )
    .run(conversationId, role, content);
  db.prepare(
    "UPDATE conversations SET updated_at = datetime('now') WHERE id = ?"
  ).run(conversationId);
  return db
    .prepare("SELECT id, role, content, created_at FROM messages WHERE id = ?")
    .get(info.lastInsertRowid);
}

function setConversationTitle(id, title) {
  db.prepare("UPDATE conversations SET title = ? WHERE id = ?").run(
    title,
    id
  );
}

function deleteConversation(id) {
  db.prepare("DELETE FROM conversations WHERE id = ?").run(id);
}

module.exports = {
  createConversation,
  listConversations,
  getConversation,
  addMessage,
  setConversationTitle,
  deleteConversation,
};
