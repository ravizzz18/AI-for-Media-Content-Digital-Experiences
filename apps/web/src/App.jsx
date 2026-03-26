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
  const [theme, setTheme] = useState(() => localStorage.getItem("contentify.theme") || "dark");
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

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("contentify.theme", theme);
  }, [theme]);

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
              theme={theme}
              onToggleTheme={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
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
              theme={theme}
              onToggleTheme={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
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
                theme={theme}
                onToggleTheme={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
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

function LandingPage({ mode, user, onLogout, onAuthenticated, theme, onToggleTheme }) {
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
    <div className="lp-shell">
      <header className="lp-topbar glass">
        <div className="brand-mark">
          <strong>Contentify</strong>
          <span>AI Studio Platform</span>
        </div>
        <div className="lp-actions">
          <button type="button" className="chip" onClick={onToggleTheme}>{theme === "dark" ? "Light" : "Dark"} Mode</button>
          <nav className="auth-nav lp-nav">
            <Link to="/signup" className={mode === "signup" ? "active" : ""}>Sign Up</Link>
            <Link to="/login" className={mode === "login" ? "active" : ""}>Log In</Link>
          </nav>
        </div>
      </header>

      {user ? (
        <div className="auth-session">
          <span>Signed in as {user.email}</span>
          <div className="auth-session-actions">
            <Link to="/app">Open Workspace</Link>
            <button type="button" onClick={onLogout}>Switch account</button>
          </div>
        </div>
      ) : null}

      <section className="lp-hero glass">
        <article className="lp-copy">
          <p className="kicker">NEXT-GEN CREATOR OPERATING SYSTEM</p>
          <h1>Design, schedule, and optimize content in one immersive AI-first workflow.</h1>
          <p>
            A premium command center for creators and teams with smart writing assistance,
            campaign orchestration, and actionable analytics.
          </p>
          <div className="feature-badges">
            <span>Live AI Feedback</span>
            <span>Smart Channel Planner</span>
            <span>Performance Signals</span>
            <span>Adaptive Personas</span>
          </div>
          <div className="lp-metrics">
            <MetricCard title="+48%" subtitle="Average engagement uplift" />
            <MetricCard title="2.3x" subtitle="Faster campaign execution" />
            <MetricCard title="4 views" subtitle="Workspace modularity" />
          </div>
        </article>

        <article className="lp-auth">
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
        </article>
      </section>

      <section className="landing-features lp-features">
        <FeatureCard
          title="Immersive Workspace"
          text="Context-rich editor, AI transforms, and tagging all in one focused environment."
        />
        <FeatureCard
          title="Smart Navigation"
          text="Move through planner, analytics, and content library instantly with adaptive side rails."
        />
        <FeatureCard
          title="Data Visualization"
          text="Monitor channel momentum with visual metrics and behavior-driven recommendations."
        />
        <FeatureCard
          title="Personalized AI Guidance"
          text="Role-aware prompts and real-time assistant signals reduce friction and boost quality."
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
  personaData,
  theme,
  onToggleTheme
}) {
  const [activeView, setActiveView] = useState("workspace");
  const [layoutMode, setLayoutMode] = useState(() => localStorage.getItem("contentify.layout") || "balanced");
  const [focusMode, setFocusMode] = useState(false);

  useEffect(() => {
    localStorage.setItem("contentify.layout", layoutMode);
  }, [layoutMode]);

  const channelPerformance = useMemo(() => {
    const map = {};
    (analytics.records || []).forEach((item) => {
      map[item.channel] = (map[item.channel] || 0) + item.impressions;
    });
    const entries = Object.entries(map).sort((a, b) => b[1] - a[1]);
    const peak = entries[0]?.[1] || 1;
    return entries.map(([channel, value]) => ({
      channel,
      value,
      width: Math.max(12, Math.round((value / peak) * 100))
    }));
  }, [analytics.records]);

  const navItems = [
    { id: "workspace", label: "Workspace" },
    { id: "planner", label: "Planner" },
    { id: "analytics", label: "Analytics" },
    { id: "library", label: "Library" }
  ];

  return (
    <div className={`cmd-shell ${layoutMode} ${focusMode ? "focus" : ""}`}>
      <aside className="cmd-sidebar glass">
        <h1>Contentify</h1>
        <p>Command Center</p>
        <nav>
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={activeView === item.id ? "active" : ""}
              onClick={() => setActiveView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <section className="cmd-main">
        <header className="cmd-top glass">
          <div className="user-chip cmd-user">
            {user.picture ? <img src={user.picture} alt={user.name} className="user-avatar" /> : null}
            <div>
              <strong>{user.name}</strong>
              <p>{user.email}</p>
            </div>
          </div>

          <div className="top-actions cmd-actions">
            <button type="button" onClick={onToggleTheme}>
              {theme === "dark" ? "Light Mode" : "Dark Mode"}
            </button>
            <button type="button" onClick={() => setLayoutMode((current) => (current === "balanced" ? "compact" : "balanced"))}>
              {layoutMode === "balanced" ? "Compact" : "Balanced"}
            </button>
            <button type="button" onClick={() => setFocusMode((current) => !current)}>
              {focusMode ? "Exit Focus" : "Focus Mode"}
            </button>
            <button type="button" className="ghost-btn" onClick={handleLogout}>Log out</button>
          </div>
        </header>

        <section className="kpi-grid cmd-kpis">
          <KpiCard label="Content Items" value={contentList.length} note="Active drafts and assets" />
          <KpiCard label="Performance Score" value={`${scoreAverage}%`} note="Average content quality index" />
          <KpiCard label="Engagement Rate" value={`${analytics.insights.engagementRate ?? 0}%`} note="Cross-channel audience reaction" />
          <KpiCard label="CTR" value={`${analytics.insights.clickThroughRate ?? 0}%`} note="Click-through performance" />
        </section>

        {message ? <div className="message modern">{message}</div> : null}

        <div className="cmd-grid">
          <div className="cmd-workspace glass">
            {activeView === "workspace" ? (
              <section>
                <h2>Immersive Content Workspace</h2>
                <form onSubmit={handleCreateContent} className="stack">
                  <input
                    placeholder="Content title"
                    value={draft.title}
                    onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
                    required
                  />
                  <textarea
                    placeholder="Write your next campaign draft..."
                    value={draft.body}
                    onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))}
                    rows={8}
                    required
                  />
                  <div className="split">
                    <select value={draft.type} onChange={(event) => setDraft((current) => ({ ...current, type: event.target.value }))}>
                      <option value="article">Article</option>
                      <option value="video-script">Video Script</option>
                      <option value="carousel">Carousel</option>
                      <option value="newsletter">Newsletter</option>
                    </select>
                    <select value={draft.channel} onChange={(event) => setDraft((current) => ({ ...current, channel: event.target.value }))}>
                      <option value="blog">Blog</option>
                      <option value="linkedin">LinkedIn</option>
                      <option value="instagram">Instagram</option>
                      <option value="x">X</option>
                    </select>
                  </div>
                  <div className="actions">
                    <button type="submit">Save</button>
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
            ) : null}

            {activeView === "planner" ? (
              <section>
                <h2>Smart Planner & Scheduling</h2>
                <div className="stack">
                  <label>Discovery topic</label>
                  <div className="split">
                    <input value={topic} onChange={(event) => setTopic(event.target.value)} />
                    <button type="button" onClick={handleDiscovery}>Discover</button>
                  </div>
                </div>

                <ul className="list modern">
                  {discoveryIdeas.map((idea) => (
                    <li key={idea}>{idea}</li>
                  ))}
                </ul>

                <div className="planner-footer">
                  <button type="button" onClick={handleQuickSchedule}>Generate Smart Slot</button>
                </div>

                <ul className="list compact">
                  {scheduleList.map((item) => (
                    <li key={item.id}>
                      <strong>{item.title}</strong>
                      <span>{new Date(item.publishAt).toLocaleString()} · {item.channels.join(", ")}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {activeView === "analytics" ? (
              <section>
                <h2>Data-Driven Insights</h2>
                <p className="insight">{analytics.insights.recommendation}</p>
                <div className="channel-bars">
                  {channelPerformance.length ? channelPerformance.map((entry) => (
                    <article key={entry.channel} className="bar-row">
                      <div className="bar-head">
                        <strong>{entry.channel.toUpperCase()}</strong>
                        <span>{entry.value}</span>
                      </div>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${entry.width}%` }} />
                      </div>
                    </article>
                  )) : <p className="insight">No analytics yet.</p>}
                </div>
                <ul className="list compact">
                  {(analytics.records || []).slice(0, 6).map((record) => (
                    <li key={record.id}>
                      <strong>{record.channel.toUpperCase()}</strong>
                      <span>
                        {record.impressions} impressions · {record.clicks} clicks · {record.likes + record.comments + record.shares} interactions
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {activeView === "library" ? (
              <section>
                <h2>Content Library & Personalization</h2>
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
                <h3>Recent Content</h3>
                <ul className="list compact">
                  {contentList.slice(0, 8).map((item) => (
                    <li key={item.id}>
                      <strong>{item.title}</strong>
                      <span>{item.channel} · {item.type} · {item.tags?.join(", ")}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          <aside className="cmd-assistant glass">
            <h3>AI Feedback Panel</h3>
            <p className="assistant-note">Context-aware guidance updates based on your active workspace section.</p>
            <ul className="assistant-list">
              <li><strong>Now Viewing:</strong> {activeView}</li>
              <li><strong>Top Channel:</strong> {analytics.insights.topChannel ?? "n/a"}</li>
              <li><strong>Recommendation:</strong> {analytics.insights.recommendation ?? "Generate content to receive guidance."}</li>
              <li><strong>Persona Focus:</strong> {(personaData?.focus || []).slice(0, 2).join(" · ") || "Set persona profile"}</li>
            </ul>
          </aside>
        </div>
      </section>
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
      <p className="auth-note">Use Google or email/password credentials to sign in.</p>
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
      <p className="auth-note">Use Google or email/password credentials to sign in.</p>
      {authError ? <p className="warning">{authError}</p> : null}
    </aside>
  );
}

function MetricCard({ title, subtitle }) {
  return (
    <article className="metric-card">
      <strong>{title}</strong>
      <span>{subtitle}</span>
    </article>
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

function KpiCard({ label, value, note }) {
  return (
    <article className="kpi-card">
      <p>{label}</p>
      <strong>{value}</strong>
      {note ? <span>{note}</span> : null}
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
