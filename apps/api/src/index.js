import "dotenv/config";
import express from "express";
import cors from "cors";
import { db } from "./data/store.js";
import {
  summarizeText,
  transformContent,
  suggestImprovements,
  extractTags,
  discoverContent,
  buildPerformanceInsights
} from "./services/aiService.js";
import { verifyGoogleCredential, createAppSession, hashPassword, comparePassword } from "./services/authService.js";

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get("/api/health", (_, response) => {
  response.json({ status: "ok", service: "Contentify API" });
});

app.post("/api/auth/google", async (request, response) => {
  const { credential } = request.body;
  if (!credential) {
    return response.status(400).json({ error: "Google credential is required" });
  }

  try {
    const user = await verifyGoogleCredential(credential);
    const session = createAppSession(user);
    return response.status(200).json({ user, session });
  } catch (error) {
    console.error("Google auth failed:", error?.message || error);
    return response.status(401).json({
      error: "Google authentication failed",
      detail: error?.message || "Unknown error"
    });
  }
});

app.post("/api/auth/signup", async (request, response) => {
  const { name, email, password } = request.body;

  if (!name || !email || !password) {
    return response.status(400).json({ error: "name, email and password are required" });
  }

  if (password.length < 8) {
    return response.status(400).json({ error: "Password must be at least 8 characters" });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const alreadyExists = db.users.find((user) => user.email === normalizedEmail);
  if (alreadyExists) {
    return response.status(409).json({ error: "Account already exists for this email" });
  }

  const passwordHash = await hashPassword(password);
  const user = {
    id: crypto.randomUUID(),
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash,
    authProvider: "local"
  };

  db.users.unshift(user);
  const session = createAppSession(user);
  return response.status(201).json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      authProvider: user.authProvider
    },
    session
  });
});

app.post("/api/auth/login", async (request, response) => {
  const { email, password } = request.body;
  if (!email || !password) {
    return response.status(400).json({ error: "email and password are required" });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = db.users.find((item) => item.email === normalizedEmail);
  if (!user) {
    return response.status(401).json({ error: "Invalid email or password" });
  }

  const isValid = await comparePassword(password, user.passwordHash);
  if (!isValid) {
    return response.status(401).json({ error: "Invalid email or password" });
  }

  const session = createAppSession(user);
  return response.status(200).json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      authProvider: user.authProvider
    },
    session
  });
});

app.get("/api/content", (_, response) => {
  response.json(db.contents);
});

app.post("/api/content", (request, response) => {
  const { title, body, type = "article", channel = "blog" } = request.body;
  if (!title || !body) {
    return response.status(400).json({ error: "title and body are required" });
  }

  const content = {
    id: crypto.randomUUID(),
    title,
    body,
    type,
    channel,
    tags: extractTags(`${title} ${body}`),
    status: "draft",
    updatedAt: new Date().toISOString(),
    performanceScore: 0
  };

  db.contents.unshift(content);
  return response.status(201).json(content);
});

app.put("/api/content/:id", (request, response) => {
  const { id } = request.params;
  const index = db.contents.findIndex((item) => item.id === id);
  if (index < 0) {
    return response.status(404).json({ error: "Content not found" });
  }

  db.contents[index] = {
    ...db.contents[index],
    ...request.body,
    updatedAt: new Date().toISOString()
  };

  return response.json(db.contents[index]);
});

app.post("/api/ai/summarize", (request, response) => {
  const { text, maxSentences = 2 } = request.body;
  const summary = summarizeText(text, maxSentences);
  response.json({ summary });
});

app.post("/api/ai/transform", (request, response) => {
  const { text, tone, channel } = request.body;
  const transformed = transformContent(text, tone, channel);
  response.json({ transformed });
});

app.post("/api/ai/suggestions", (request, response) => {
  const payload = request.body;
  response.json(suggestImprovements(payload));
});

app.post("/api/tagging", (request, response) => {
  const { text } = request.body;
  response.json({ tags: extractTags(text) });
});

app.post("/api/ai/tags", (request, response) => {
  const { text } = request.body;
  response.json({ tags: extractTags(text) });
});

app.get("/api/discovery", (request, response) => {
  const ideas = discoverContent(request.query.topic);
  response.json({ ideas });
});

app.post("/api/discovery", (request, response) => {
  const ideas = discoverContent(request.body?.topic);
  response.json({ ideas });
});

app.get("/api/schedule", (_, response) => {
  response.json(db.schedules);
});

app.post("/api/schedule", (request, response) => {
  const { contentId = null, title = "Untitled", channels = [], publishAt } = request.body;
  if (!publishAt || !channels.length) {
    return response.status(400).json({ error: "publishAt and channels are required" });
  }

  const item = {
    id: crypto.randomUUID(),
    contentId,
    title,
    channels,
    publishAt,
    status: "queued"
  };

  db.schedules.unshift(item);
  return response.status(201).json(item);
});

app.get("/api/analytics", (_, response) => {
  response.json({
    records: db.analytics,
    insights: buildPerformanceInsights(db.analytics)
  });
});

app.post("/api/analytics/engagement", (request, response) => {
  const { contentId, channel, impressions = 0, clicks = 0, likes = 0, comments = 0, shares = 0 } = request.body;
  if (!contentId || !channel) {
    return response.status(400).json({ error: "contentId and channel are required" });
  }

  const record = {
    id: crypto.randomUUID(),
    contentId,
    channel,
    impressions,
    clicks,
    likes,
    comments,
    shares,
    createdAt: new Date().toISOString()
  };

  db.analytics.unshift(record);
  return response.status(201).json({
    record,
    insights: buildPerformanceInsights(db.analytics)
  });
});

app.get("/api/personalization/:persona", (request, response) => {
  const persona = request.params.persona.toLowerCase();
  const profile = db.personas[persona];
  if (!profile) {
    return response.status(404).json({ error: "Persona not found" });
  }
  response.json(profile);
});

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
