import { useEffect, useMemo, useRef, useState } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { api } from "./lib/api";

const defaultDraft = {
  title: "",
  body: "",
  type: "article",
  channel: "blog"
};

const AUTH_STORAGE_KEY = "contentify.auth";
const GOOGLE_SCRIPT_ID = "google-identity-script";

function readSavedAuth() {
  const raw = localStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export default function App() {
  const [auth, setAuth] = useState(readSavedAuth);
  const [draft, setDraft] = useState(defaultDraft);
  const [contentList, setContentList] = useState([]);
  const [summary, setSummary] = useState("");
  const [transformed, setTransformed] = useState("");
  const [suggestions, setSuggestions] = useState(null);
  const [tags, setTags] = useState([]);
  const [topic, setTopic] = useState("digital storytelling");
  const [discoveryIdeas, setDiscoveryIdeas] = useState([]);
  const [analytics, setAnalytics] = useState({ records: [], insights: {} });
  const [scheduleList, setScheduleList] = useState([]);
  const [persona, setPersona] = useState("marketer");
  const [personaData, setPersonaData] = useState(null);
  const [message, setMessage] = useState("");
  const user = auth?.user ?? null;

  const scoreAverage = useMemo(() => {
    if (!contentList.length) return 0;
    const total = contentList.reduce((sum, item) => sum + (item.performanceScore || 0), 0);
    return Math.round(total / contentList.length);
  }, [contentList]);

  async function loadDashboard() {
    const [contents, discovery, analyticsPayload, schedulePayload, personaPayload] = await Promise.all([
      api.getContent(),
      api.discovery(topic),
      api.analytics(),
      api.getSchedule(),
      api.persona(persona)
    ]);

    setContentList(contents);
    setDiscoveryIdeas(discovery.ideas || []);
    setAnalytics(analyticsPayload);
    setScheduleList(schedulePayload || []);
    setPersonaData(personaPayload);
  }

  useEffect(() => {
    if (!user) {
      return;
    }
    loadDashboard().catch((error) => setMessage(error.message));
  }, [user]);

  function handleAuthenticated(nextAuth) {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextAuth));
    setAuth(nextAuth);
    setMessage("");
  }

  function handleLogout() {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setAuth(null);
    setMessage("You have been logged out.");
  }

  async function refreshPersona(nextPersona) {
    setPersona(nextPersona);
    const payload = await api.persona(nextPersona);
    setPersonaData(payload);
  }

  async function handleCreateContent(event) {
    event.preventDefault();
    const created = await api.createContent(draft);
    setContentList((current) => [created, ...current]);
    setMessage("Content created successfully.");
    setDraft(defaultDraft);
  }

  async function handleSummarize() {
    const payload = await api.summarize(draft.body);
    setSummary(payload.summary);
  }

  async function handleTransform() {
    const payload = await api.transform({ text: draft.body, tone: "engaging", channel: draft.channel });
    setTransformed(payload.transformed);
  }

  async function handleSuggest() {
    const payload = await api.suggestions({
      draft: draft.body,
      audience: "busy marketing managers",
      goal: "engagement growth"
    });
    setSuggestions(payload);
  }

  async function handleTagging() {
    const payload = await api.tags(`${draft.title} ${draft.body}`);
    setTags(payload.tags || []);
  }

  async function handleDiscovery() {
    const payload = await api.discovery(topic);
    setDiscoveryIdeas(payload.ideas || []);
  }

  async function handleQuickSchedule() {
    const first = contentList[0];
    if (!first) {
      setMessage("Create content before scheduling.");
      return;
    }

    await api.schedule({
      contentId: first.id,
      title: first.title,
      channels: [first.channel, "linkedin"],
      publishAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString()
    });

    setScheduleList(await api.getSchedule());
    setMessage("Smart schedule item created.");
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/signup"
          element={
            <LandingPage
              mode="signup"
              user={user}
              onLogout={handleLogout}
              onAuthenticated={handleAuthenticated}
            />
          }
        />
        <Route
          path="/login"
          element={
            <LandingPage
              mode="login"
              user={user}
              onLogout={handleLogout}
              onAuthenticated={handleAuthenticated}
            />
          }
        />
        <Route
          path="/app"
          element={
            user ? (
              <DashboardPage
                user={user}
                message={message}
                contentList={contentList}
                scoreAverage={scoreAverage}
                analytics={analytics}
                draft={draft}
                setDraft={setDraft}
                handleLogout={handleLogout}
                handleCreateContent={handleCreateContent}
                handleSummarize={handleSummarize}
                handleTransform={handleTransform}
                handleSuggest={handleSuggest}
                handleTagging={handleTagging}
                summary={summary}
                transformed={transformed}
                suggestions={suggestions}
                tags={tags}
                topic={topic}
                setTopic={setTopic}
                handleDiscovery={handleDiscovery}
                discoveryIdeas={discoveryIdeas}
                handleQuickSchedule={handleQuickSchedule}
                scheduleList={scheduleList}
                persona={persona}
                refreshPersona={refreshPersona}
                personaData={personaData}
              />
            ) : (
              <Navigate to="/signup" replace />
            )
          }
        />
        <Route path="/" element={<Navigate to={user ? "/app" : "/signup"} replace />} />
        <Route path="*" element={<Navigate to={user ? "/app" : "/signup"} replace />} />
      </Routes>
    </BrowserRouter>
  );
}

function LandingPage({ mode, user, onLogout, onAuthenticated }) {
  const [authError, setAuthError] = useState("");
  const googleButtonRef = useRef(null);
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const navigate = useNavigate();

  useEffect(() => {
    if (!clientId) {
      return;
    }

    const initialize = () => {
      if (!window.google?.accounts?.id || !googleButtonRef.current) {
        return;
      }

      window.google.accounts.id.initialize({
        client_id: clientId,
        ux_mode: "popup",
        callback: async (response) => {
          try {
            const authPayload = await api.googleAuth(response.credential);
            setAuthError("");
            onAuthenticated(authPayload);
            navigate("/app", { replace: true });
          } catch (error) {
            setAuthError(error.message || "Google sign-in failed. Check credentials and API config.");
          }
        }
      });

      googleButtonRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: "filled_blue",
        text: mode === "signup" ? "signup_with" : "signin_with",
        size: "large",
        shape: "pill",
        width: 320
      });
    };

    const existingScript = document.getElementById(GOOGLE_SCRIPT_ID);
    if (existingScript) {
      initialize();
      return;
    }

    const script = document.createElement("script");
    script.id = GOOGLE_SCRIPT_ID;
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initialize;
    document.head.appendChild(script);
  }, [clientId, mode, navigate, onAuthenticated]);

  return (
    <div className="landing-shell">
      <header className="landing-header">
        <strong>Contentify</strong>
        <div className="auth-nav">
          <Link
            to="/signup"
            className={mode === "signup" ? "active" : ""}
          >
            Sign Up
          </Link>
          <Link
            to="/login"
            className={mode === "login" ? "active" : ""}
          >
            Log In
          </Link>
        </div>
      </header>

      {user ? (
        <div className="auth-session">
          <span>Signed in as {user.email}</span>
          <div className="auth-session-actions">
            <Link to="/app">Go to Workspace</Link>
            <button type="button" onClick={onLogout}>Use another account</button>
          </div>
        </div>
      ) : null}

      <section className="landing-hero">
        <div>
          <p className="kicker">Create. Optimize. Distribute.</p>
          <h1>Turn ideas into high-performing content experiences with Contentify.</h1>
          <p>
            Contentify helps writers, designers, and marketers create, edit, summarize, transform, schedule,
            and optimize content with real-time AI guidance and audience-focused insights.
          </p>
          <div className="feature-badges">
            <span>AI suggestions</span>
            <span>Smart scheduling</span>
            <span>Engagement analytics</span>
            <span>Cross-channel publishing</span>
          </div>
        </div>

        {mode === "signup" ? (
          <SignUpPage
            clientId={clientId}
            authError={authError}
            googleButtonRef={googleButtonRef}
          />
        ) : (
          <LoginPage
            clientId={clientId}
            authError={authError}
            googleButtonRef={googleButtonRef}
          />
        )}
      </section>

      <section className="landing-features">
        <FeatureCard
          title="AI Content Studio"
          text="Write faster with real-time suggestions, summaries, tone transformations, and smart tagging."
        />
        <FeatureCard
          title="Social Media Planner"
          text="Plan campaigns, auto-schedule top content windows, and keep publishing calendars organized."
        />
        <FeatureCard
          title="Performance Intelligence"
          text="Track engagement metrics, identify top channels, and get optimization recommendations."
        />
        <FeatureCard
          title="Personalized Creative Assistant"
          text="Get role-based guidance for writers, designers, and marketers with audience-aware insights."
        />
      </section>
    </div>
  );
}

function DashboardPage({
  user,
  message,
  contentList,
  scoreAverage,
  analytics,
  draft,
  setDraft,
  handleLogout,
  handleCreateContent,
  handleSummarize,
  handleTransform,
  handleSuggest,
  handleTagging,
  summary,
  transformed,
  suggestions,
  tags,
  topic,
  setTopic,
  handleDiscovery,
  discoveryIdeas,
  handleQuickSchedule,
  scheduleList,
  persona,
  refreshPersona,
  personaData
}) {
  return (
    <div className="app-shell">
      <div className="topbar">
        <div className="user-chip">
          {user.picture ? <img src={user.picture} alt={user.name} className="user-avatar" /> : null}
          <div>
            <strong>{user.name}</strong>
            <p>{user.email}</p>
          </div>
        </div>
        <button type="button" className="ghost-btn" onClick={handleLogout}>Log out</button>
      </div>

      <header className="hero">
        <div>
          <p className="kicker">AI Creative Assistant</p>
          <h1>Contentify Workspace</h1>
          <p>
            Plan, create, transform, schedule, and optimize multimedia content with real-time AI support for
            writers, designers, and marketers.
          </p>
        </div>
        <div className="hero-stats">
          <StatCard label="Content Items" value={contentList.length} />
          <StatCard label="Avg. Performance" value={`${scoreAverage}%`} />
          <StatCard label="Engagement Rate" value={`${analytics.insights.engagementRate ?? 0}%`} />
        </div>
      </header>

      {message ? <div className="message">{message}</div> : null}

      <main className="grid">
        <section className="panel">
          <h2>Creator Studio</h2>
          <form onSubmit={handleCreateContent} className="stack">
            <input
              placeholder="Content title"
              value={draft.title}
              onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
              required
            />
            <textarea
              placeholder="Write your content draft..."
              value={draft.body}
              onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))}
              rows={7}
              required
            />
            <div className="split">
              <select
                value={draft.type}
                onChange={(event) => setDraft((current) => ({ ...current, type: event.target.value }))}
              >
                <option value="article">Article</option>
                <option value="video-script">Video Script</option>
                <option value="carousel">Carousel</option>
                <option value="newsletter">Newsletter</option>
              </select>
              <select
                value={draft.channel}
                onChange={(event) => setDraft((current) => ({ ...current, channel: event.target.value }))}
              >
                <option value="blog">Blog</option>
                <option value="linkedin">LinkedIn</option>
                <option value="instagram">Instagram</option>
                <option value="x">X</option>
              </select>
            </div>
            <div className="actions">
              <button type="submit">Save Content</button>
              <button type="button" onClick={handleSummarize}>Summarize</button>
              <button type="button" onClick={handleTransform}>Transform</button>
              <button type="button" onClick={handleSuggest}>Suggest</button>
              <button type="button" onClick={handleTagging}>Tag</button>
            </div>
          </form>
          <div className="result-grid">
            <Result title="Summary" content={summary} />
            <Result title="Transformed Output" content={transformed} />
            <Result
              title="Real-time Suggestions"
              content={
                suggestions
                  ? [
                      suggestions.audienceInsight,
                      suggestions.goalInsight,
                      ...(suggestions.realtimeSuggestions || [])
                    ].join("\n")
                  : ""
              }
            />
            <Result title="Auto Tags" content={tags.join(", ")} />
          </div>
        </section>

        <section className="panel">
          <h2>Smart Planning & Discovery</h2>
          <div className="stack">
            <label>Content discovery topic</label>
            <div className="split">
              <input value={topic} onChange={(event) => setTopic(event.target.value)} />
              <button type="button" onClick={handleDiscovery}>Discover Ideas</button>
            </div>
            <ul className="list">
              {discoveryIdeas.map((idea) => (
                <li key={idea}>{idea}</li>
              ))}
            </ul>
          </div>
          <h3>Automated Scheduling</h3>
          <button type="button" onClick={handleQuickSchedule}>Generate Smart Slot</button>
          <ul className="list compact">
            {scheduleList.map((item) => (
              <li key={item.id}>
                <strong>{item.title}</strong>
                <span>{new Date(item.publishAt).toLocaleString()} · {item.channels.join(", ")}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>Performance & Engagement Analytics</h2>
          <div className="split stats-inline">
            <StatCard label="CTR" value={`${analytics.insights.clickThroughRate ?? 0}%`} />
            <StatCard label="Top Channel" value={analytics.insights.topChannel ?? "n/a"} />
          </div>
          <p className="insight">{analytics.insights.recommendation}</p>
          <ul className="list compact">
            {analytics.records.slice(0, 6).map((record) => (
              <li key={record.id}>
                <strong>{record.channel.toUpperCase()}</strong>
                <span>
                  {record.impressions} impressions · {record.clicks} clicks · {record.likes + record.comments + record.shares} interactions
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>Personalization Assistant</h2>
          <div className="split">
            <select value={persona} onChange={(event) => refreshPersona(event.target.value)}>
              <option value="writer">Writer</option>
              <option value="designer">Designer</option>
              <option value="marketer">Marketer</option>
            </select>
          </div>
          <p className="insight">Preferred tone: {personaData?.preferredTone}</p>
          <ul className="list compact">
            {(personaData?.focus || []).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>

          <h3>Content Library</h3>
          <ul className="list compact">
            {contentList.slice(0, 6).map((item) => (
              <li key={item.id}>
                <strong>{item.title}</strong>
                <span>{item.channel} · {item.type} · {item.tags?.join(", ")}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}

function SignUpPage({ clientId, authError, googleButtonRef }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  async function handleSignup(event) {
    event.preventDefault();
    try {
      await api.signup(form);
      setFormError("");
      setFormSuccess("Account created successfully. You can now log in.");
      setForm({ name: "", email: "", password: "" });
      setTimeout(() => navigate("/login"), 600);
    } catch (error) {
      setFormSuccess("");
      setFormError(error.message || "Sign up failed.");
    }
  }

  return (
    <aside className="auth-card">
      <p className="auth-page-tag">Sign Up Page</p>
      <h3>Create your Contentify account</h3>
      <p>Join Contentify and launch AI-assisted creation, planning, optimization, and distribution workflows.</p>
      <form className="auth-form" onSubmit={handleSignup}>
        <input
          placeholder="Full name"
          value={form.name}
          onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
          required
        />
        <input
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
          required
        />
        <input
          type="password"
          placeholder="Password (min 8 chars)"
          value={form.password}
          onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
          required
          minLength={8}
        />
        <button type="submit">Create Account</button>
        {formError ? <p className="warning">{formError}</p> : null}
        {formSuccess ? <p className="success">{formSuccess}</p> : null}
      </form>

      <p className="auth-divider">or continue with Google</p>
      <ul className="auth-list">
        <li>Get personalized creative suggestions instantly</li>
        <li>Auto-tag and transform content by channel</li>
        <li>Unlock analytics-driven publishing insights</li>
      </ul>
      {clientId ? (
        <div ref={googleButtonRef} />
      ) : (
        <p className="warning">Set `VITE_GOOGLE_CLIENT_ID` in `apps/web/.env` to enable Google login.</p>
      )}
      <p className="auth-note">Google is the only supported authentication method.</p>
      {authError ? <p className="warning">{authError}</p> : null}
    </aside>
  );
}

function LoginPage({ clientId, authError, googleButtonRef }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [formError, setFormError] = useState("");

  async function handleLogin(event) {
    event.preventDefault();
    try {
      const payload = await api.login(form);
      localStorage.setItem("contentify.auth", JSON.stringify(payload));
      setFormError("");
      navigate("/app", { replace: true });
      window.location.reload();
    } catch (error) {
      setFormError(error.message || "Login failed.");
    }
  }

  return (
    <aside className="auth-card">
      <p className="auth-page-tag">Log In Page</p>
      <h3>Welcome back to Contentify</h3>
      <p>Sign in to continue managing campaigns, schedules, and AI-optimized digital content in one place.</p>
      <form className="auth-form" onSubmit={handleLogin}>
        <input
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
          required
        />
        <input
          type="password"
          placeholder="Password"
          value={form.password}
          onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
          required
        />
        <button type="submit">Log In</button>
        {formError ? <p className="warning">{formError}</p> : null}
      </form>

      <p className="auth-divider">or continue with Google</p>
      <ul className="auth-list">
        <li>Resume saved drafts and campaign plans</li>
        <li>Review engagement analytics and recommendations</li>
        <li>Publish faster with your existing workflows</li>
      </ul>
      {clientId ? (
        <div ref={googleButtonRef} />
      ) : (
        <p className="warning">Set `VITE_GOOGLE_CLIENT_ID` in `apps/web/.env` to enable Google login.</p>
      )}
      <p className="auth-note">Google is the only supported authentication method.</p>
      {authError ? <p className="warning">{authError}</p> : null}
    </aside>
  );
}

function FeatureCard({ title, text }) {
  return (
    <article className="feature-card">
      <h3>{title}</h3>
      <p>{text}</p>
    </article>
  );
}

function StatCard({ label, value }) {
  return (
    <article className="stat-card">
      <p>{label}</p>
      <strong>{value}</strong>
    </article>
  );
}

function Result({ title, content }) {
  return (
    <article className="result">
      <h4>{title}</h4>
      <pre>{content || "Run an AI action to generate output."}</pre>
    </article>
  );
}
