const API_BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:4000";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json"
    },
    ...options
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    const message = payload.detail
      ? `${payload.error ?? "Request failed"}: ${payload.detail}`
      : payload.error ?? "Request failed";
    throw new Error(message);
  }

  return response.json();
}

export const api = {
  googleAuth: (credential) =>
    request("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential })
    }),
  signup: (payload) =>
    request("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  login: (payload) =>
    request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  getContent: () => request("/api/content"),
  createContent: (payload) =>
    request("/api/content", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  summarize: (text) =>
    request("/api/ai/summarize", {
      method: "POST",
      body: JSON.stringify({ text, maxSentences: 2 })
    }),
  transform: (payload) =>
    request("/api/ai/transform", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  suggestions: (payload) =>
    request("/api/ai/suggestions", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  tags: (text) =>
    request("/api/tagging", {
      method: "POST",
      body: JSON.stringify({ text })
    }),
  discovery: (topic) => request(`/api/discovery?topic=${encodeURIComponent(topic)}`),
  schedule: (payload) =>
    request("/api/schedule", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  getSchedule: () => request("/api/schedule"),
  analytics: () => request("/api/analytics"),
  persona: (name) => request(`/api/personalization/${name}`)
};
