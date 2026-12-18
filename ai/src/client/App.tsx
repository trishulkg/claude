import { useEffect, useState } from "react";

type Mode = "hashtag" | "script" | "reddit";
interface Line {
  step: string;
  label: string;
}

function LoginGate({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!code || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (res.ok) onAuthenticated();
      else setError("Incorrect code.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ maxWidth: 320, margin: "120px auto", fontFamily: "system-ui", padding: "0 16px" }}>
      <h1 style={{ fontSize: 20 }}>Enter access code</h1>
      <input
        type="password"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        style={{ width: "100%", padding: 8, fontSize: 16, boxSizing: "border-box" }}
        autoFocus
      />
      <button onClick={submit} disabled={busy} style={{ marginTop: 12, padding: "10px 20px", fontSize: 16 }}>
        {busy ? "Checking…" : "Enter"}
      </button>
      {error && <p style={{ color: "crimson", marginTop: 16 }}>⚠ {error}</p>}
    </main>
  );
}

function Generator() {
  const [mode, setMode] = useState<Mode>("hashtag");
  const [text, setText] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [caption, setCaption] = useState("");
  const [publishLines, setPublishLines] = useState<Line[]>([]);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedMediaId, setPublishedMediaId] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  async function publish() {
    if (!videoId || publishing) return;
    setPublishing(true);
    setPublishLines([]);
    setPublishError(null);
    setPublishedMediaId(null);
    try {
      const res = await fetch("/api/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: videoId, caption }),
      });
      if (!res.ok || !res.body) {
        setPublishError(`Request failed (${res.status})`);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop() ?? "";
        for (const part of parts) {
          const dataLine = part.split("\n").find((l) => l.startsWith("data: "));
          if (!dataLine) continue;
          const evt = JSON.parse(dataLine.slice(6));
          if (evt.type === "progress") setPublishLines((p) => [...p, { step: evt.step, label: evt.label }]);
          else if (evt.type === "published") setPublishedMediaId(evt.mediaId);
          else if (evt.type === "error") setPublishError(evt.error);
        }
      }
    } catch (e) {
      setPublishError(e instanceof Error ? e.message : String(e));
    } finally {
      setPublishing(false);
    }
  }

  async function generate() {
    if ((mode !== "reddit" && !text.trim()) || busy) return;
    setBusy(true);
    setLines([]);
    setError(null);
    setVideoUrl(null);
    setVideoId(null);
    setPublishLines([]);
    setPublishError(null);
    setPublishedMediaId(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, text }),
      });
      if (!res.ok || !res.body) {
        setError(`Request failed (${res.status})`);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop() ?? "";
        for (const part of parts) {
          const dataLine = part.split("\n").find((l) => l.startsWith("data: "));
          if (!dataLine) continue;
          const evt = JSON.parse(dataLine.slice(6));
          if (evt.type === "progress") setLines((p) => [...p, { step: evt.step, label: evt.label }]);
          else if (evt.type === "done") {
            setVideoUrl(evt.url);
            setVideoId(evt.id);
          } else if (evt.type === "error") setError(evt.error);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ maxWidth: 560, margin: "40px auto", fontFamily: "system-ui", padding: "0 16px" }}>
      <h1>AI Carousel Generator</h1>

      <div style={{ display: "flex", gap: 16, margin: "16px 0" }}>
        <label>
          <input type="radio" checked={mode === "hashtag"} onChange={() => setMode("hashtag")} /> Hashtag
        </label>
        <label>
          <input type="radio" checked={mode === "script"} onChange={() => setMode("script")} /> Script
        </label>
        <label>
          <input type="radio" checked={mode === "reddit"} onChange={() => setMode("reddit")} /> Reddit
        </label>
      </div>

      {mode === "reddit" ? (
        <p style={{ color: "#555" }}>
          Picks a random top-upvoted dark joke posted in the last 6 hours across the top dark-joke subreddits.
        </p>
      ) : (
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={mode === "hashtag" ? "#fitness" : "Paste your 35–45 word script…"}
          rows={mode === "hashtag" ? 1 : 5}
          style={{ width: "100%", padding: 8, fontSize: 16, boxSizing: "border-box" }}
        />
      )}

      <button onClick={generate} disabled={busy} style={{ marginTop: 12, padding: "10px 20px", fontSize: 16 }}>
        {busy ? "Generating…" : "Generate"}
      </button>

      {lines.length > 0 && (
        <ul style={{ marginTop: 16 }}>
          {lines.map((l, i) => (
            <li key={i}>{l.label}</li>
          ))}
        </ul>
      )}

      {error && <p style={{ color: "crimson", marginTop: 16 }}>⚠ {error}</p>}

      {videoUrl && (
        <div style={{ marginTop: 24 }}>
          <video src={videoUrl} controls style={{ width: "100%", borderRadius: 8 }} />
          <a href={videoUrl} download style={{ display: "inline-block", marginTop: 12 }}>
            ⬇ Download video
          </a>
        </div>
      )}

      {videoId && (
        <div style={{ marginTop: 24, borderTop: "1px solid #ddd", paddingTop: 24 }}>
          <h2 style={{ fontSize: 16 }}>Publish to Instagram</h2>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Caption (optional)"
            rows={2}
            style={{ width: "100%", padding: 8, fontSize: 16, boxSizing: "border-box" }}
          />
          <button
            onClick={publish}
            disabled={publishing || !!publishedMediaId}
            style={{ marginTop: 12, padding: "10px 20px", fontSize: 16 }}
          >
            {publishing ? "Publishing…" : publishedMediaId ? "Published" : "Publish to Instagram"}
          </button>

          {publishLines.length > 0 && (
            <ul style={{ marginTop: 16 }}>
              {publishLines.map((l, i) => (
                <li key={i}>{l.label}</li>
              ))}
            </ul>
          )}

          {publishError && <p style={{ color: "crimson", marginTop: 16 }}>⚠ {publishError}</p>}
          {publishedMediaId && (
            <p style={{ color: "green", marginTop: 16 }}>✓ Published. Media ID: {publishedMediaId}</p>
          )}
        </div>
      )}
    </main>
  );
}

export default function App() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/session")
      .then((r) => r.json())
      .then((d) => setAuthenticated(!!d.authenticated))
      .catch(() => setAuthenticated(false));
  }, []);

  if (authenticated === null) return null;
  if (!authenticated) return <LoginGate onAuthenticated={() => setAuthenticated(true)} />;
  return <Generator />;
}
