const convoListEl = document.getElementById("convoList");
const messagesEl = document.getElementById("messages");
const emptyStateEl = document.getElementById("emptyState");
const chatTitleEl = document.getElementById("chatTitle");
const chatMetaEl = document.getElementById("chatMeta");
const composerForm = document.getElementById("composerForm");
const composerInput = document.getElementById("composerInput");
const sendBtn = document.getElementById("sendBtn");
const historyBtn = document.getElementById("historyBtn");
const newConvoBtn = document.getElementById("newConvoBtn");

let currentConvoId = null;
let conversations = [];

init();

async function init() {
  await refreshConvoList();
  if (conversations.length > 0) {
    selectConversation(conversations[0].id);
  }
}

// ---------- Data loading ----------

async function refreshConvoList() {
  const res = await fetch("/api/conversations");
  conversations = await res.json();
  renderConvoList();
}

async function selectConversation(id) {
  currentConvoId = id;
  renderConvoList();
  const res = await fetch(`/api/conversations/${id}`);
  if (!res.ok) return;
  const convo = await res.json();
  renderConversation(convo);
  composerInput.disabled = false;
  sendBtn.disabled = false;
  composerInput.focus();
}

// ---------- Rendering ----------

function renderConvoList() {
  convoListEl.innerHTML = "";

  if (conversations.length === 0) {
    const empty = document.createElement("p");
    empty.className = "convo-empty";
    empty.textContent = "No conversations yet.";
    convoListEl.appendChild(empty);
    return;
  }

  for (const convo of conversations) {
    const item = document.createElement("div");
    item.className = "convo-item" + (convo.id === currentConvoId ? " active" : "");
    item.setAttribute("role", "button");
    item.tabIndex = 0;

    const textWrap = document.createElement("div");
    textWrap.className = "convo-text";

    const title = document.createElement("div");
    title.className = "convo-title";
    title.textContent = convo.title;

    const preview = document.createElement("div");
    preview.className = "convo-preview";
    preview.textContent = convo.last_message || "No messages yet";

    textWrap.appendChild(title);
    textWrap.appendChild(preview);

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "convo-delete";
    deleteBtn.setAttribute("aria-label", "Delete conversation");
    deleteBtn.textContent = "✕";
    deleteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteConversation(convo.id);
    });

    item.appendChild(textWrap);
    item.appendChild(deleteBtn);

    item.addEventListener("click", () => selectConversation(convo.id));
    item.addEventListener("keydown", (e) => {
      if (e.key === "Enter") selectConversation(convo.id);
    });

    convoListEl.appendChild(item);
  }
}

function renderConversation(convo) {
  chatTitleEl.textContent = convo.title;
  chatMetaEl.textContent = `${convo.messages.length} message${convo.messages.length === 1 ? "" : "s"}`;

  messagesEl.innerHTML = "";

  if (convo.messages.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.innerHTML = `<p class="empty-mark">§</p><p>This conversation is empty. Say something to begin.</p>`;
    messagesEl.appendChild(empty);
    return;
  }

  convo.messages.forEach((msg, i) => appendMessageEl(msg, i + 1));
  scrollToBottom();
}

function appendMessageEl(msg, index, { pending = false, isError = false } = {}) {
  const row = document.createElement("div");
  row.className = `message ${msg.role}${pending ? " pending" : ""}${isError ? " error" : ""}`;

  const indexEl = document.createElement("div");
  indexEl.className = "message-index";
  indexEl.textContent = String(index).padStart(2, "0");

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = msg.content;

  row.appendChild(indexEl);
  row.appendChild(bubble);
  messagesEl.appendChild(row);
  return row;
}

function scrollToBottom() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// ---------- Actions ----------

historyBtn.addEventListener("click", () => {
  document.body.classList.toggle("history-open");
  convoListEl.scrollIntoView({ behavior: "smooth", block: "start" });
});

newConvoBtn.addEventListener("click", async () => {
  const res = await fetch("/api/conversations", { method: "POST" });
  const convo = await res.json();
  await refreshConvoList();
  selectConversation(convo.id);
});

async function deleteConversation(id) {
  await fetch(`/api/conversations/${id}`, { method: "DELETE" });
  if (currentConvoId === id) {
    currentConvoId = null;
    composerInput.disabled = true;
    sendBtn.disabled = true;
    chatTitleEl.textContent = "No conversation selected";
    chatMetaEl.textContent = "";
    messagesEl.innerHTML = `<div class="empty-state" id="emptyState"><p class="empty-mark">§</p><p>Start a new conversation, or select one from the list, to begin.</p></div>`;
  }
  await refreshConvoList();
  if (!currentConvoId && conversations.length > 0) {
    selectConversation(conversations[0].id);
  }
}

composerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const content = composerInput.value.trim();
  if (!content || !currentConvoId) return;

  const existingEmpty = messagesEl.querySelector(".empty-state");
  if (existingEmpty) existingEmpty.remove();

  const nextIndex = messagesEl.querySelectorAll(".message").length + 1;
  appendMessageEl({ role: "user", content }, nextIndex);
  scrollToBottom();

  composerInput.value = "";
  autoGrow();
  composerInput.disabled = true;
  sendBtn.disabled = true;

  const pendingRow = appendMessageEl(
    { role: "assistant", content: "Thinking…" },
    nextIndex + 1,
    { pending: true }
  );
  scrollToBottom();

  try {
    const res = await fetch(`/api/conversations/${currentConvoId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    const data = await res.json();

    if (!res.ok) {
      pendingRow.classList.remove("pending");
      pendingRow.classList.add("error");
      pendingRow.querySelector(".bubble").textContent =
        data.error || "Something went wrong reaching the AI provider.";
    } else {
      pendingRow.classList.remove("pending");
      pendingRow.querySelector(".bubble").textContent = data.assistantMessage.content;
    }
  } catch (err) {
    pendingRow.classList.remove("pending");
    pendingRow.classList.add("error");
    pendingRow.querySelector(".bubble").textContent = "Network error — is the server running?";
  }

  await refreshConvoList();
  composerInput.disabled = false;
  sendBtn.disabled = false;
  composerInput.focus();
  scrollToBottom();
});

composerInput.addEventListener("input", autoGrow);
composerInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    composerForm.requestSubmit();
  }
});

function autoGrow() {
  composerInput.style.height = "auto";
  composerInput.style.height = Math.min(composerInput.scrollHeight, 160) + "px";
}
