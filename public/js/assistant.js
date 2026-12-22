document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("assistant-form");
  const input = document.getElementById("message");
  const messages = document.getElementById("chat-messages");
  const status = document.getElementById("assistant-status");
  const sendButton = document.getElementById("send-button");
  const clearButton = document.getElementById("clear-chat-button");
  const counter = document.getElementById("message-counter");
  const promptChips = document.querySelectorAll(".prompt-chip[data-prompt]");

  if (!form || !input || !messages || !status || !sendButton) {
    return;
  }

  // Frontend hanya memanggil backend sendiri. API key dan pemanggilan
  // Gemini hanya ada di server (POST /api/chat).
  const CHAT_ENDPOINT = "/api/chat";
  const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content || "";
  const REQUEST_TIMEOUT_MS = 100000;
  const MAX_LENGTH = Number(input.getAttribute("maxlength")) || 4000;
  const BUTTON_LABEL = sendButton.textContent.trim();
  const READY_TEXT = status.textContent.trim();
  const initialGreetingHtml = messages.querySelector('[data-initial="true"]')?.cloneNode(true);

  const LABELS = {
    user: "Anda",
    assistant: "AI Assistant",
    error: "Kesalahan"
  };

  let isSending = false;
  let loadingBubble = null;

  function scrollToBottom() {
    messages.scrollTop = messages.scrollHeight;
  }

  function updateCounter() {
    if (!counter) return;
    const length = Array.from(input.value).length;
    counter.textContent = `${length.toLocaleString("id-ID")} / ${MAX_LENGTH.toLocaleString("id-ID")}`;
  }

  // Merender teks inline (**bold**, *italic*, `code`) secara aman tanpa innerHTML.
  function appendInlineFormatted(parent, line) {
    const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
    let lastIndex = 0;
    let match;

    while ((match = pattern.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parent.appendChild(document.createTextNode(line.slice(lastIndex, match.index)));
      }

      const token = match[0];
      let el;
      if (token.startsWith("**") && token.endsWith("**")) {
        el = document.createElement("strong");
        el.textContent = token.slice(2, -2);
      } else if (token.startsWith("*") && token.endsWith("*")) {
        el = document.createElement("em");
        el.textContent = token.slice(1, -1);
      } else {
        el = document.createElement("code");
        el.textContent = token.slice(1, -1);
      }

      parent.appendChild(el);
      lastIndex = pattern.lastIndex;
    }

    if (lastIndex < line.length) {
      parent.appendChild(document.createTextNode(line.slice(lastIndex)));
    }
  }

  // Merender paragraf dan daftar bullet secara aman lewat node DOM.
  function renderFormattedReply(container, rawText) {
    const lines = String(rawText || "").replace(/\r\n?/g, "\n").split("\n");
    let currentList = null;

    function closeList() {
      if (currentList) {
        container.appendChild(currentList);
        currentList = null;
      }
    }

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        closeList();
        continue;
      }

      const bulletMatch = line.match(/^(?:[-*•]|\d+\.)\s+(.*)$/);
      if (bulletMatch) {
        if (!currentList) {
          currentList = document.createElement("ul");
        }
        const li = document.createElement("li");
        appendInlineFormatted(li, bulletMatch[1]);
        currentList.appendChild(li);
      } else {
        closeList();
        const p = document.createElement("p");
        appendInlineFormatted(p, line);
        container.appendChild(p);
      }
    }

    closeList();
  }

  function createBubble(role, extraClass) {
    const wrapper = document.createElement("div");
    wrapper.className =
      role === "user"
        ? "message user-message"
        : "message assistant-message";

    if (extraClass) {
      wrapper.classList.add(extraClass);
    }

    const label = document.createElement("span");
    label.className = "message-label";
    label.textContent = LABELS[role] || LABELS.assistant;

    const content = document.createElement("div");
    content.className = "message-content";

    wrapper.appendChild(label);
    wrapper.appendChild(content);

    return { wrapper, content };
  }

  // role: "user" | "assistant" | "error"
  function addMessage(role, text) {
    const bubbleRole = role === "error" ? "error" : role;
    const { wrapper, content } = createBubble(
      bubbleRole,
      role === "error" ? "error-message" : ""
    );

    if (role === "assistant") {
      renderFormattedReply(content, text);
    } else {
      // textContent agar input pengguna/error tidak pernah diinterpretasikan sebagai HTML.
      content.textContent = text;
    }

    messages.appendChild(wrapper);
    scrollToBottom();
  }

  function showLoading() {
    const { wrapper, content } = createBubble("assistant", "loading-message");

    wrapper.setAttribute("aria-hidden", "true");

    for (let i = 0; i < 3; i += 1) {
      const dot = document.createElement("span");
      dot.className = "loading-dot";
      content.appendChild(dot);
    }

    const text = document.createElement("span");
    text.className = "loading-text";
    text.textContent = "AI sedang menjawab…";
    content.appendChild(text);

    messages.appendChild(wrapper);
    loadingBubble = wrapper;
    scrollToBottom();
  }

  function hideLoading() {
    if (loadingBubble) {
      loadingBubble.remove();
      loadingBubble = null;
    }
  }

  function setSending(sending) {
    isSending = sending;
    sendButton.disabled = sending;
    sendButton.textContent = sending ? "Mengirim..." : BUTTON_LABEL;
  }

  function fallbackMessage(statusCode) {
    if (statusCode === 400) return "Pertanyaan tidak valid.";
    if (statusCode === 403) {
      return "Token keamanan (CSRF) tidak valid. Muat ulang halaman lalu coba lagi.";
    }
    if (statusCode === 404) return "Layanan chat belum tersedia di server.";
    if (statusCode === 429) {
      return "Kuota atau batas permintaan Gemini tercapai. Silakan coba beberapa saat lagi.";
    }
    if (statusCode === 504) {
      return "Gemini tidak merespons dalam batas waktu. Silakan coba lagi.";
    }
    if (statusCode === 502) {
      return "Terjadi kesalahan pada layanan Gemini. Silakan coba lagi nanti.";
    }
    if (statusCode >= 500) {
      return "Server sedang bermasalah. Silakan coba lagi nanti.";
    }
    return "Terjadi kesalahan saat memproses pertanyaan.";
  }

  async function readJson(response) {
    const raw = await response.text();
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  async function requestReply(message) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(CHAT_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "X-CSRF-Token": csrfToken
        },
        body: JSON.stringify({ message }),
        signal: controller.signal
      });

      const result = await readJson(response);

      if (!response.ok || !result || result.success !== true) {
        const serverMessage =
          result && typeof result.message === "string"
            ? result.message.trim()
            : "";

        const statusMessage = [403, 429, 504].includes(response.status)
          ? fallbackMessage(response.status)
          : serverMessage || fallbackMessage(response.status);
        throw new Error(statusMessage);
      }

      const reply =
        result.data && (result.data.balasan ?? result.data.reply);

      if (typeof reply !== "string" || !reply.trim()) {
        throw new Error("Format jawaban dari server tidak sesuai.");
      }

      return reply;
    } catch (error) {
      if (error.name === "AbortError") {
        throw new Error("Permintaan terlalu lama. Silakan coba lagi.");
      }

      if (error instanceof TypeError) {
        throw new Error(
          "Tidak dapat terhubung ke server. Periksa koneksi Anda."
        );
      }

      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (isSending) return;

    const message = input.value.trim();

    if (!message) {
      input.value = "";
      updateCounter();
      input.setAttribute("aria-invalid", "true");
      status.textContent = "Pertanyaan tidak boleh kosong.";
      input.focus();
      return;
    }

    input.removeAttribute("aria-invalid");
    setSending(true);
    status.textContent = "AI sedang menjawab…";

    addMessage("user", message);
    showLoading();

    try {
      const reply = await requestReply(message);

      hideLoading();
      addMessage("assistant", reply);

      input.value = "";
      updateCounter();
      status.textContent = "Jawaban diterima.";
    } catch (error) {
      console.error("Assistant request failed:", error.message);

      hideLoading();
      addMessage("error", error.message);
      status.textContent = "Terjadi kesalahan.";
    } finally {
      setSending(false);
      input.focus();
    }
  });

  // Enter = kirim, Shift+Enter = baris baru. Abaikan Enter saat IME aktif.
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (event.isComposing || event.keyCode === 229) return;

    event.preventDefault();

    if (typeof form.requestSubmit === "function") {
      form.requestSubmit();
    } else {
      form.dispatchEvent(
        new Event("submit", { cancelable: true, bubbles: true })
      );
    }
  });

  input.addEventListener("input", () => {
    updateCounter();
    if (input.hasAttribute("aria-invalid") && input.value.trim()) {
      input.removeAttribute("aria-invalid");
      status.textContent = READY_TEXT;
    }
  });

  promptChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      if (isSending) return;
      input.value = chip.dataset.prompt || "";
      updateCounter();
      input.removeAttribute("aria-invalid");
      input.focus();
    });
  });

  if (clearButton) {
    clearButton.addEventListener("click", () => {
      if (isSending) return;
      messages.replaceChildren();
      if (initialGreetingHtml) {
        messages.appendChild(initialGreetingHtml.cloneNode(true));
      }
      status.textContent = READY_TEXT;
      input.focus();
    });
  }

  updateCounter();
});
