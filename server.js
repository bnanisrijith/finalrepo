require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const cors = require("cors");
const path = require("path");
const { GoogleGenerativeAI } = require("@google/generative-ai");

// Models
const User = require("./models/User");
const Chat = require("./models/Chat");

const app = express();

/* ================= MIDDLEWARE ================= */
app.use(cors());
app.use(express.json());

// ✅ Serve frontend files correctly
app.use(express.static(path.join(__dirname, "public")));

// ✅ Default route → login page
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "login.html"));
});

// Safe OPTIONS handler (preflight)
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept, Authorization"
  );
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");

  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

/* ================= DATABASE ================= */
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB error:", err.message));

/* ================= GEMINI SETUP ================= */
if (!process.env.GEMINI_API_KEY) {
  console.error("❌ GEMINI_API_KEY missing");
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({
  model: "gemini-2.5-flash"
});

/* ================= AUTH ================= */

app.post("/api/signup", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password required" });
  }

  try {
    const exists = await User.findOne({ email });
    if (exists) {
      return res.status(400).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create({ email, password: hashedPassword });

    res.json({ message: "Signup successful" });
  } catch (err) {
    res.status(500).json({ message: "Server error during signup" });
  }
});

app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    res.json({ message: "Login successful", email });
  } catch (err) {
    res.status(500).json({ message: "Server error during login" });
  }
});

/* ================= AI CHAT ================= */

app.post("/api/chat", async (req, res) => {
  try {
    const { message, userEmail } = req.body;

    if (!message || !message.trim()) {
      return res.json({ reply: "Please ask a valid question." });
    }

    let context = "";
    if (userEmail) {
      const lastChat = await Chat.findOne({ userEmail }).sort({ createdAt: -1 });
      if (lastChat) {
        context = `
Previous question:
${lastChat.message}

Previous answer:
${lastChat.reply}
`;
      }
    }

    const prompt = `
You are an AI Career Guidance Assistant.

Rules:
- Maintain the same topic unless user clearly changes it
- Short follow-ups refer to previous topic
- Answer in short points only
- No markdown

Context:
${context}

User question:
${message}
`;

    const result = await model.generateContent(prompt);
    const reply = result.response.text();

    if (userEmail) {
      await Chat.create({ userEmail, message, reply });
    }

    res.json({ reply });
  } catch (err) {
    console.error("❌ Gemini error:", err.message);
    res.json({ reply: "⚠️ AI service temporarily unavailable." });
  }
});

/* ================= HISTORY ================= */

app.get("/api/history/:email", async (req, res) => {
  try {
    const chats = await Chat.find({ userEmail: req.params.email });
    res.json(chats);
  } catch {
    res.status(500).json({ message: "Error fetching history" });
  }
});

/* ================= SERVER ================= */

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ one.ai running at http://localhost:${PORT}`);
});
