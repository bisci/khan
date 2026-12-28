import { sql } from "./db";

const PLAYLISTS = [
  "Pocket & Desk",
  "Home Secrets",
  "Sky & Water",
  "Nature Tricks",
  "Quiet Tech",
  "Move Along",
];

export const CHANNEL_ABOUT = `Calm English Shorts that show how everyday things work — pens, zippers, planes, bikes, and more.

General audience. Original scripts. AI-assisted pictures and a human-sounding American English voice. No jokes, no copied clips, no copyrighted music.

Two Shorts a day. Subscribe for the next explainer.

@AiAutomation-r2v`;

export const CHANNEL_KEYWORDS =
  "how it works explained science education shorts english everyday machines";

export async function youtubeAccessToken(): Promise<string> {
  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim() ?? "";
  const secret = await sql<{ refresh_token: string }>(
    "select refresh_token from youtube_secrets where id = 1",
  );
  const refresh = secret[0]?.refresh_token?.trim() ?? "";
  if (!clientId || !clientSecret || !refresh) {
    throw new Error("YouTube is not connected.");
  }
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refresh,
      grant_type: "refresh_token",
    }),
  });
  if (!tokenRes.ok) {
    throw new Error("Google would not refresh the YouTube token. Connect YouTube again.");
  }
  const payload = (await tokenRes.json()) as { access_token?: string };
  if (!payload.access_token) {
    throw new Error("Google did not return an access token.");
  }
  return payload.access_token;
}

async function ytGet(path: string, token: string) {
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const body = await res.json();
  if (!res.ok) {
    throw new Error("YouTube API read failed.");
  }
  return body as Record<string, unknown>;
}

async function ytPost(path: string, token: string, json: unknown) {
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(json),
  });
  if (!res.ok) {
    throw new Error("YouTube API write failed.");
  }
  return (await res.json()) as Record<string, unknown>;
}

async function ytPut(path: string, token: string, json: unknown) {
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}`, {
    method: "PUT",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(json),
  });
  if (!res.ok) {
    throw new Error("YouTube API update failed.");
  }
  return (await res.json()) as Record<string, unknown>;
}

export async function optimizeConnectedChannel(): Promise<{ title: string; playlists: number }> {
  const token = await youtubeAccessToken();
  const list = (await ytGet(
    "channels?part=id,snippet,brandingSettings&mine=true",
    token,
  )) as { items?: { id: string; snippet?: { title?: string }; brandingSettings?: Record<string, unknown> }[] };
  const channel = list.items?.[0];
  if (!channel?.id) {
    throw new Error("No YouTube channel on this Google account.");
  }
  const branding = (channel.brandingSettings ?? {}) as {
    channel?: Record<string, string>;
    image?: unknown;
  };
  const channelBrand = { ...(branding.channel ?? {}) };
  channelBrand.description = CHANNEL_ABOUT;
  channelBrand.keywords = CHANNEL_KEYWORDS;
  channelBrand.defaultLanguage = "en";
  await ytPut("channels?part=brandingSettings", token, {
    id: channel.id,
    brandingSettings: {
      ...branding,
      channel: channelBrand,
    },
  });

  const existing = (await ytGet("playlists?part=snippet&mine=true&maxResults=50", token)) as {
    items?: { snippet?: { title?: string } }[];
  };
  const have = new Set((existing.items ?? []).map((item) => item.snippet?.title ?? ""));
  let created = 0;
  for (const title of PLAYLISTS) {
    if (have.has(title)) continue;
    await ytPost("playlists?part=snippet,status", token, {
      snippet: {
        title,
        description: `${title} — original how-it-works explainers from Ai Automation.`,
        defaultLanguage: "en",
      },
      status: { privacyStatus: "public" },
    });
    created += 1;
  }
  const title = channel.snippet?.title ?? "";
  if (title) {
    await sql(
      "update youtube_oauth set channel_title = $1, updated_at = now() where id = 1",
      [title],
    );
  }
  return { title, playlists: PLAYLISTS.length + created };
}
