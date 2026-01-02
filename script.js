const BACKEND_URL = "http://localhost:3000"; // local test

async function sendMessage() {
  const input = document.getElementById("input");
  const chat = document.getElementById("chat");

  if (!input.value.trim()) return;

  const userEmail = localStorage.getItem("user") || null;

  chat.innerHTML += `<p class="user">${input.value}</p>`;

  const userMessage = input.value;
  input.value = "";

  try {
    const res = await fetch(`${BACKEND_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: userMessage,
        userEmail: userEmail
      })
    });

    const data = await res.json();
    chat.innerHTML += `<p class="bot">${data.reply}</p>`;
    chat.scrollTop = chat.scrollHeight;

  } catch (err) {
    console.error(err);
    chat.innerHTML += `<p class="bot">Server error 😢</p>`;
  }
}

// ✅ REQUIRED for card clicks
function setPrompt(text) {
  const input = document.getElementById("input");
  input.value = text;
  sendMessage();
}
