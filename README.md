# Correspondence — a small AI chatbot app

A full-stack chat application: an Express + SQLite backend, a plain HTML/CSS/JS
frontend, and an adapter that can talk to several different AI providers.

## Features

- Chat UI with conversation history, a text box, and a send button.
- Real-time-feeling updates (the assistant's reply appears as soon as it comes back,
  with a "Thinking…" placeholder while it's in flight).
- "New conversation" button.
- Conversations are saved to a local SQLite file (`data.sqlite3`), so they survive
  server restarts. You can revisit any past conversation from the sidebar, or
  delete it with the ✕ button.
- Works with **OpenAI, Groq, OpenRouter, Google Gemini, or Anthropic** — just change
  two lines in `.env`. OpenRouter and Groq both have free tiers that work well here.

## 1. Install dependencies

```bash
npm install
```

## 2. Configure your AI provider

Copy the example env file:

```bash
cp .env.example .env
```

Then edit `.env`:

```
PROVIDER=openrouter
API_KEY=your-api-key-here
MODEL=meta-llama/llama-3.1-8b-instruct
```

Notes per provider:

| PROVIDER     | Where to get a key                        | Example MODEL value                  |
|--------------|--------------------------------------------|----------------------------------------|
| `openrouter` | https://openrouter.ai/keys | `meta-llama/llama-3.1-8b-instruct` |
| `groq`       | https://console.groq.com/keys (free tier)  | `llama-3.1-8b-instant`                 |
| `openai`     | https://platform.openai.com/api-keys       | `gpt-4o-mini`                          |
| `gemini`     | https://aistudio.google.com/apikey (free tier) | `gemini-1.5-flash`                  |
| `anthropic`  | https://console.anthropic.com/             | `claude-3-5-haiku-20241022`            |

## 3. Run it

```bash
npm start
```

Then open **http://localhost:3000** in your browser.

## How it's put together

```
src/
  server.js      Express app + REST routes
  db.js          SQLite schema + query helpers (better-sqlite3)
  aiProvider.js  One function, getAIReply(), that adapts to whichever
                 provider you configured
public/
  index.html     Page shell
  style.css      Styling
  app.js         Frontend logic (fetch calls, rendering, no framework)
data.sqlite3     Created automatically on first run
```

### API routes

| Method | Path                              | Purpose                              |
|--------|------------------------------------|---------------------------------------|
| GET    | `/api/conversations`               | List all conversations                |
| POST   | `/api/conversations`               | Create a new, empty conversation      |
| GET    | `/api/conversations/:id`           | Get one conversation + its messages   |
| DELETE | `/api/conversations/:id`           | Delete a conversation                 |
| POST   | `/api/conversations/:id/messages`  | Send a user message, get the AI reply |

Each `POST /messages` call sends the **entire conversation history** to the AI
provider, so the model has full context of the conversation so far — not just
the latest message.

## Troubleshooting

- **"No API_KEY set"** — you haven't copied `.env.example` to `.env`, or left
  `API_KEY` blank.
- **502 error in the chat** — the provider rejected the request. Double-check
  your `MODEL` name matches what your provider expects, and that your key has
  quota remaining.
- Want to start over? Stop the server and delete `data.sqlite3` — it will be
  recreated empty next time you run `npm start`.
