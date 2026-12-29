import { DevicePoller } from "./poller";

export const dynamic = "force-dynamic";

const SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube",
  "https://www.googleapis.com/auth/youtube.force-ssl",
].join(" ");

export default async function YoutubeConnect({
  searchParams,
}: {
  searchParams: Promise<{ user?: string; verify?: string; mode?: string }>;
}) {
  const q = await searchParams;
  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim() ?? "";
  const google = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  google.searchParams.set("client_id", clientId);
  google.searchParams.set("redirect_uri", "http://127.0.0.1");
  google.searchParams.set("response_type", "code");
  google.searchParams.set("scope", SCOPES);
  google.searchParams.set("access_type", "offline");
  google.searchParams.set("prompt", "consent");

  if (q.mode === "paste") {
    return (
      <main>
        <div className="brand">Ai Automation</div>
        <h1>Finish YouTube login</h1>
        <div className="card">
          <p>
            1.{" "}
            <a className="button" href={google.toString()} target="_blank" rel="noreferrer">
              Open Google
            </a>
          </p>
          <p>
            2. Channel wale Gmail se allow karo. Browser <code>127.0.0.1</code> pe ruk sakta hai — yeh
            theek hai.
          </p>
          <p>3. Address bar ki poori URL, ya <code>code=</code> ke baad wala hissa, yahan paste karo.</p>
          <form action="/api/youtube/paste-code" method="post">
            <p>
              <input
                name="code"
                required
                autoComplete="off"
                style={{ width: "100%", padding: "12px", borderRadius: 8, border: "1px solid #2a3146" }}
              />
            </p>
            <button type="submit" className="button">
              Save channel
            </button>
          </form>
        </div>
        <p>
          <a href="/" style={{ color: "var(--gold)" }}>
            Back
          </a>
        </p>
      </main>
    );
  }

  const verify = q.verify || "https://www.google.com/device";
  const user = q.user || "";
  return (
    <main>
      <div className="brand">Ai Automation</div>
      <h1>Connect YouTube</h1>
      <div className="card">
        <p>Google pe yeh code type karo:</p>
        <p className="status" style={{ fontSize: "2rem", letterSpacing: "0.12em" }}>
          {user}
        </p>
        <p>
          <a className="button" href={verify} target="_blank" rel="noreferrer">
            Open Google device login
          </a>
        </p>
        <p>Allow ke baad yeh page khud connect ho jayega.</p>
      </div>
      <DevicePoller />
    </main>
  );
}
