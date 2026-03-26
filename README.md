# Contentify — AI-Powered Digital Content Platform

Contentify is a modern full-stack platform that helps writers, designers, and marketers create, optimize, and distribute multimedia content with AI support.

The app now opens on a dedicated landing page with **Google-only signup/login**, then unlocks the authenticated Contentify workspace.

## Key features

- Landing page with product overview and feature sections
- Google-only signup/login via Google Identity Services
- Authenticated dashboard workspace for content operations
- Content creation and editing workflow for multimedia-ready drafts
- AI-assisted summarization, transformation, tagging, and real-time suggestions
- Content discovery and idea generation by topic
- Social planning with automated scheduling slots
- Engagement analytics and performance recommendations
- Persona-based personalization (`writer`, `designer`, `marketer`)
- Responsive dashboard UI for productivity and cross-channel content operations

## Tech stack

- Frontend: React + Vite
- Backend: Node.js + Express
- Data: In-memory seeded store (easy to replace with DB)

## Project structure

```text
apps/
  api/   # Express API for auth, content, AI tools, scheduling, analytics, personalization
  web/   # React app with landing page + authenticated dashboard
```

## Quick start

```bash
npm install
cp apps/web/.env.example apps/web/.env
cp apps/api/.env.example apps/api/.env
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:4000`

## Environment setup (required for Google login)

Set these values in your env files:

- `apps/web/.env`
  - `VITE_API_BASE=http://localhost:4000`
  - `VITE_GOOGLE_CLIENT_ID=<your-google-oauth-client-id>`
- `apps/api/.env`
  - `PORT=4000`
  - `GOOGLE_CLIENT_ID=<same-google-oauth-client-id>`
  - `APP_JWT_SECRET=<long-random-secret>`

Without `VITE_GOOGLE_CLIENT_ID`, the landing page shows a setup message and Google sign-in button is disabled.

## Build production frontend

```bash
npm run build
```

## Core API endpoints

- `POST /api/auth/google`
- `GET /api/content`
- `POST /api/content`
- `PUT /api/content/:id`
- `POST /api/ai/summarize`
- `POST /api/ai/transform`
- `POST /api/ai/suggestions`
- `POST /api/tagging`
- `GET /api/discovery?topic=...`
- `GET /api/schedule`
- `POST /api/schedule`
- `GET /api/analytics`
- `POST /api/analytics/engagement`
- `GET /api/personalization/:persona`

## Notes

- This implementation is intentionally lightweight and production-ready in structure.
- Replace in-memory store in `apps/api/src/data/store.js` with Postgres/Mongo when scaling.
- AI utility methods in `apps/api/src/services/aiService.js` are deterministic placeholders, designed to be swapped with LLM APIs.
- Google token verification is implemented in `apps/api/src/services/authService.js`.
