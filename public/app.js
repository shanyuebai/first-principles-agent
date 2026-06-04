const messagesEl = document.querySelector("#messages");
const form = document.querySelector("#chatForm");
const input = document.querySelector("#messageInput");
const modeBadge = document.querySelector("#modeBadge");
const chips = document.querySelectorAll("[data-prompt]");

const history = [];

function addMessage(role, content, options = {}) {
  const article = document.createElement("article");
  article.className = `message ${role}`;
  if (options.typing) article.dataset.typing = "true";

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "user" ? "你" : "FP";

  const bubble = document.createElement("div");
  bubble.className = options.typing ? "bubble typing" : "bubble";
  bubble.textContent = content;

  article.append(avatar, bubble);
  messagesEl.append(article);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return article;
}

function autosize() {
  input.style.height = "auto";
  input.style.height = `${Math.min(input.scrollHeight, 180)}px`;
}

async function sendMessage(content) {
  const text = content.trim();
  if (!text) return;

  history.push({ role: "user", content: text });
  addMessage("user", text);
  input.value = "";
  autosize();

  const typing = addMessage("assistant", "正在拆解约束...", { typing: true });
  form.querySelector("button").disabled = true;

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "请求失败");

    typing.remove();
    history.push({ role: "assistant", content: data.text });
    addMessage("assistant", data.text);
    modeBadge.textContent = data.mode === "live" ? "Live" : "Demo";
    modeBadge.classList.toggle("live", data.mode === "live");
  } catch (error) {
    typing.remove();
    addMessage("assistant", `【系统错误】\n${error.message}\n\n检查后端是否启动，或确认 OPENAI_API_KEY 是否配置正确。`);
  } finally {
    form.querySelector("button").disabled = false;
    input.focus();
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(input.value);
});

input.addEventListener("input", autosize);

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

chips.forEach((chip) => {
  chip.addEventListener("click", () => {
    input.value = chip.dataset.prompt;
    autosize();
    input.focus();
  });
});
