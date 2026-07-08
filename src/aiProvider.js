const fetch = require("node-fetch");

const PROVIDER = (process.env.PROVIDER || "openrouter").toLowerCase();
const API_KEY = process.env.API_KEY || "";
const MODEL = process.env.MODEL || "";

/**
 * Send the full conversation (array of {role, content}) to the configured
 * provider and return the assistant's reply text.
 */
async function getAIReply(history, systemPrompt) {
  if (!API_KEY) {
    throw new Error(
      "No API_KEY set. Copy .env.example to .env and add your key."
    );
  }

  switch (PROVIDER) {
    case "openai":
      return callOpenAICompatible("https://api.openai.com/v1/chat/completions", history, systemPrompt);
    case "groq":
      return callOpenAICompatible("https://api.groq.com/openai/v1/chat/completions", history, systemPrompt);
    case "openrouter":
      return callOpenAICompatible("https://openrouter.ai/api/v1/chat/completions", history, systemPrompt);
    case "anthropic":
      return callAnthropic(history, systemPrompt);
    case "gemini":
      return callGemini(history, systemPrompt);
    default:
      throw new Error(`Unknown PROVIDER "${PROVIDER}". Use openai, groq, openrouter, anthropic, or gemini.`);
  }
}

// OpenAI-style /chat/completions endpoint. Works for OpenAI, Groq, and OpenRouter.
async function callOpenAICompatible(url, history, systemPrompt) {
  const messages = [{ role: "system", content: systemPrompt }, ...history];

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages,
      temperature: 0.7,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || `Provider request failed (${res.status})`);
  }
  return data.choices?.[0]?.message?.content?.trim() || "";
}

// Anthropic /v1/messages endpoint.
async function callAnthropic(history, systemPrompt) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1024,
      system: systemPrompt,
      messages: history.map((m) => ({ role: m.role, content: m.content })),
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || `Anthropic request failed (${res.status})`);
  }
  return data.content?.[0]?.text?.trim() || "";
}

// Google Gemini generateContent endpoint.
async function callGemini(history, systemPrompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`;

  const contents = history.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents,
      systemInstruction: { parts: [{ text: systemPrompt }] },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || `Gemini request failed (${res.status})`);
  }
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
}

module.exports = { getAIReply };
