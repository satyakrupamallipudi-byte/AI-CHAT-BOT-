require("dotenv").config();
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const db = require("./db");
const { getAIReply } = require("./aiProvider");

const app = express();
const PORT = process.env.PORT || 3000;

const SYSTEM_PROMPT =
  "You are a helpful, concise assistant in a chat application. Reply in plain text.";

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

// List all conversations (most recently updated first)
app.get("/api/conversations", (req, res) => {
  res.json(db.listConversations());
});

// Create a new, empty conversation
app.post("/api/conversations", (req, res) => {
  const id = crypto.randomUUID();
  const convo = db.createConversation(id, req.body?.title);
  res.status(201).json(convo);
});

// Get a single conversation with its full message history
app.get("/api/conversations/:id", (req, res) => {
  const convo = db.getConversation(req.params.id);
  if (!convo) return res.status(404).json({ error: "Conversation not found" });
  res.json(convo);
});

// Delete a conversation and all its messages
app.delete("/api/conversations/:id", (req, res) => {
  db.deleteConversation(req.params.id);
  res.status(204).end();
});

// Send a user message, get the AI reply, persist both
app.post("/api/conversations/:id/messages", async (req, res) => {
  const { id } = req.params;
  const { content } = req.body || {};

  if (!content || !content.trim()) {
    return res.status(400).json({ error: "Message content is required" });
  }

  const convo = db.getConversation(id);
  if (!convo) return res.status(404).json({ error: "Conversation not found" });

  const userMessage = db.addMessage(id, "user", content.trim());

  // Auto-title fresh conversations from the first message
  if (convo.messages.length === 0) {
    const title = content.trim().slice(0, 48) + (content.trim().length > 48 ? "…" : "");
    db.setConversationTitle(id, title);
  }

  const history = [...convo.messages, userMessage].map((m) => ({
    role: m.role,
    content: m.content,
  }));

  try {
    const replyText = await getAIReply(history, SYSTEM_PROMPT);
    const assistantMessage = db.addMessage(id, "assistant", replyText);
    res.json({ userMessage, assistantMessage });
  } catch (err) {
    res.status(502).json({ error: err.message || "AI provider request failed" });
  }
});

app.listen(PORT, () => {
  console.log(`Chatbot server running at http://localhost:${PORT}`);
});
