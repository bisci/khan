import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "./db";

const PLAYLISTS = [
  "Pocket & Desk",
  "Home Secrets",
  "Sky & Water",
  "Nature Tricks",
  "Quiet Tech",
  "Move Along",
];

export const CHANNEL_ABOUT = `Ai Automation — calm English Shorts that show how everyday things work.

Pens, zippers, planes, bikes, locks, popcorn, and more. Original scripts. Moving cutaway explainers. General audience (not made for kids). Altered or synthetic media: AI-assisted pictures and a human-sounding American English voice. No copied clips and no copyrighted music.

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

function googleReason(status: number, payload: unknown): string {
  const err = payload as { error?: { message?: string; errors?: { reason?: string }[] } };
  const reason = err.error?.errors?.[0]?.reason ?? "";
  const message = (err.error?.message ?? "").replace(/https?:\/\/\S+/gi, "").slice(0, 140);
  return `yt ${status} ${reason} ${message}`.trim();
}

async function recordError(message: string): Promise<void> {
  const safe = message.replace(/ya29\.[A-Za-z0-9._-]+/g, "").replace(/1\/\/[A-Za-z0-9._-]+/g, "").slice(0, 240);
  try {
    await sql("alter table youtube_oauth add column if not exists last_error text not null default ''");
    await sql("update youtube_oauth set last_error = $1, updated_at = now() where id = 1", [safe]);
  } catch {
    /* ignore */
  }
}

async function recordOk(): Promise<void> {
  try {
    await sql("update youtube_oauth set last_error = '', updated_at = now() where id = 1");
  } catch {
    /* ignore */
  }
}

async function ytGet(path: string, token: string) {
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const body = await res.json();
  if (!res.ok) {
    throw new Error(googleReason(res.status, body));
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
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(googleReason(res.status, body));
  }
  return body as Record<string, unknown>;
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
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(googleReason(res.status, body));
  }
  return body as Record<string, unknown>;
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
  await ytPut("channels?part=brandingSettings", token, {
    id: channel.id,
    brandingSettings: {
      image: branding.image,
      channel: {
        title: channel.snippet?.title || "Ai Automation",
        description: CHANNEL_ABOUT,
        keywords: CHANNEL_KEYWORDS,
        defaultLanguage: "en",
        country: "US",
      },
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
  try {
    const banner = await readMedia("banner.jpg");
    const bannerRes = await fetch("https://www.googleapis.com/upload/youtube/v3/channelBanners/insert", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "image/jpeg",
        "content-length": String(banner.length),
      },
      body: new Uint8Array(banner),
    });
    if (bannerRes.ok) {
      const uploaded = (await bannerRes.json()) as { url?: string };
      if (uploaded.url) {
        await ytPut("channels?part=brandingSettings", token, {
          id: channel.id,
          brandingSettings: {
            channel: {
              title: channel.snippet?.title || "Ai Automation",
              description: CHANNEL_ABOUT,
              keywords: CHANNEL_KEYWORDS,
              defaultLanguage: "en",
              country: "US",
            },
            image: { bannerExternalUrl: uploaded.url },
          },
        });
      }
    }
  } catch {
    /* banner is optional */
  }

  try {
    const icon = await readMedia("channel-icon.jpg");
    await fetch(
      `https://www.googleapis.com/upload/youtube/v3/watermarks/set?channelId=${encodeURIComponent(channel.id)}&uploadType=media`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "image/jpeg",
          "content-length": String(icon.length),
        },
        body: new Uint8Array(icon),
      },
    );
  } catch {
    /* channel avatar API is limited; watermark is best-effort */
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

const VIDEO_DISCLOSURE =
  "Ai Automation (@AiAutomation-r2v) — original, calm English explainers of how everyday things work. " +
  "General audience. Altered or synthetic media: AI-assisted pictures and narration. " +
  "No copied clips and no copyrighted music.\n\n#Shorts #HowItWorks #Science #Explained #AiAutomation";

type FirstShort = {
  topicId: string;
  file: string;
  thumb: string;
  title: string;
  script: string;
  tags: string[];
  playlist: string;
  delayHours: number;
};

const FIRST_SHORTS: FirstShort[] = [
  {
    topicId: "ballpoint-pen",
    file: "ballpoint-pen.mp4",
    thumb: "ballpoint-pen.jpg",
    title: "How a Ballpoint Pen Works",
    script:
      "A ballpoint pen looks simple. Inside are a cap, a barrel, an ink tube, a spring, and a tiny tungsten carbide ball. That ball sits in a socket at the tip. Ink from the tube coats the ball. When you write, the ball rolls, and a thin film of ink lands on the paper. That is the whole machine.",
    tags: ["pen", "how it works", "science", "explained", "shorts"],
    playlist: "Pocket & Desk",
    delayHours: 0,
  },
  {
    topicId: "zipper",
    file: "zipper.mp4",
    thumb: "zipper.jpg",
    title: "How a Zipper Works",
    script:
      "A zipper looks simple. The slider is the engine. Each tooth has a hook and a hollow. Inside the slider is a Y-shaped channel. As you pull, that channel lifts two rows of teeth and meshes them, hook into hollow. At the bottom, a box holds the start. Pull up to close. Pull down to open. Tiny parts. One job.",
    tags: ["zipper", "how it works", "science", "explained", "shorts"],
    playlist: "Pocket & Desk",
    delayHours: 12,
  },
  {
    topicId: "airplane",
    file: "airplane.mp4",
    thumb: "airplane.jpg",
    title: "How an Airplane Flies",
    script:
      "An airplane flies because its wings push air down. Fast air over a shaped wing, plus a slight tilt, sends a stream downward. By reaction, the wing is pushed up. That upward push is lift. Engines make thrust to fight drag. The tail keeps the nose pointed. Lift, thrust, weight, drag. Four forces. One flight.",
    tags: ["airplane", "flight", "how it works", "shorts"],
    playlist: "Sky & Water",
    delayHours: 0,
  },
  {
    topicId: "bicycle-gears",
    file: "bicycle-gears.mp4",
    thumb: "bicycle-gears.jpg",
    title: "How Bicycle Gears Work",
    script:
      "Bicycle gears change how far you go per pedal turn. A big front ring and a small rear cog move you far with each spin, good for flats. A small front ring and a big rear cog multiply your force, good for hills. The chain carries the motion. Shifters only decide which pair of teeth the chain sits on.",
    tags: ["bicycle", "gears", "how it works", "shorts"],
    playlist: "Move Along",
    delayHours: 0,
  },
  {
    topicId: "popcorn",
    file: "popcorn.mp4",
    thumb: "popcorn.jpg",
    title: "How Popcorn Pops",
    script:
      "A popcorn kernel is a seed with a drop of water trapped under a hard hull. Heat turns that water into steam. Pressure builds. Around two hundred degrees Celsius the hull splits and the steamed starch bursts out, then cools into the white flake we eat. No pop without that hidden water.",
    tags: ["popcorn", "how it works", "shorts"],
    playlist: "Home Secrets",
    delayHours: 0,
  },
  {
    topicId: "lock",
    file: "lock.mp4",
    thumb: "lock.jpg",
    title: "How a Padlock Works",
    script:
      "A padlock hides pins of different heights. A spring pushes each pin so it blocks a cylinder from turning. The right key has matching bumps. Those bumps lift every pin to one even line. Then the cylinder can turn and the shackle pops free. The wrong key leaves at least one pin in the way.",
    tags: ["lock", "how it works", "shorts"],
    playlist: "Pocket & Desk",
    delayHours: 0,
  },
  {
    topicId: "velcro",
    file: "velcro.mp4",
    thumb: "velcro.jpg",
    title: "How Velcro Works",
    script:
      "Velcro copies burrs on a dog. One strip is covered with tiny stiff hooks. The other strip is a forest of soft loops. Press them together and thousands of hooks catch loops. Peel them apart and they let go, ready to catch again. No glue. Just shape.",
    tags: ["velcro", "how it works", "shorts"],
    playlist: "Pocket & Desk",
    delayHours: 0,
  },
];

async function readMedia(name: string): Promise<Buffer> {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const dirs = [
    path.join(here, "shorts"),
    path.join(here, "publish-first", "media"),
    path.join(process.cwd(), "src", "lib", "shorts"),
    path.join(process.cwd(), "src", "app", "api", "youtube", "publish-first", "media"),
    path.join(process.cwd(), "public", "first-shorts"),
  ];
  for (const dir of dirs) {
    try {
      return await readFile(path.join(dir, name));
    } catch {
      continue;
    }
  }
  throw new Error("first-shorts-missing");
}

async function uploadResumableVideo(
  token: string,
  bytes: Buffer,
  snippet: Record<string, unknown>,
  status: Record<string, unknown>,
): Promise<string> {
  const init = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json; charset=UTF-8",
        "x-upload-content-length": String(bytes.length),
        "x-upload-content-type": "video/mp4",
      },
      body: JSON.stringify({ snippet, status }),
    },
  );
  const location = init.headers.get("location");
  if (!init.ok || !location) {
    const body = await init.json().catch(() => ({}));
    throw new Error(googleReason(init.status, body) || "YouTube would not start the video upload.");
  }
  const put = await fetch(location, {
    method: "PUT",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "video/mp4",
      "content-length": String(bytes.length),
    },
    body: new Uint8Array(bytes),
  });
  if (!put.ok) {
    const body = await put.json().catch(() => ({}));
    throw new Error(googleReason(put.status, body) || "YouTube video upload failed.");
  }
  const body = (await put.json()) as { id?: string };
  if (!body.id) {
    throw new Error("YouTube did not return a video id.");
  }
  return body.id;
}

async function setThumbnail(token: string, videoId: string, jpeg: Buffer): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(videoId)}&uploadType=media`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "image/jpeg",
        "content-length": String(jpeg.length),
      },
      body: new Uint8Array(jpeg),
    },
  );
  if (!res.ok) {
    return;
  }
}

async function addToNamedPlaylist(token: string, playlistTitle: string, videoId: string): Promise<void> {
  const existing = (await ytGet("playlists?part=id,snippet&mine=true&maxResults=50", token)) as {
    items?: { id?: string; snippet?: { title?: string } }[];
  };
  const playlistId = (existing.items ?? []).find((item) => item.snippet?.title === playlistTitle)?.id;
  if (!playlistId) return;
  await ytPost("playlistItems?part=snippet", token, {
    snippet: {
      playlistId,
      resourceId: { kind: "youtube#video", videoId },
    },
  });
}

export async function publishFirstShorts(
  topicId?: string,
): Promise<{ videos: { title: string; videoId: string }[]; done: boolean }> {
  try {
    await optimizeConnectedChannel();
  } catch (error) {
    await recordError(error instanceof Error ? error.message : "optimize failed");
  }
  await sql(
    "create table if not exists youtube_uploads (topic_id text primary key, video_id text not null default '', title text not null default '', uploaded_at timestamptz not null default now())",
  );
  const token = await youtubeAccessToken();
  const videos: { title: string; videoId: string }[] = [];
  const alreadyAll = await sql<{ topic_id: string }>("select topic_id from youtube_uploads");
  const have = new Set(alreadyAll.map((row) => row.topic_id));
  const pending = FIRST_SHORTS.filter((item) => !have.has(item.topicId));
  const wanted = topicId
    ? FIRST_SHORTS.filter((item) => item.topicId === topicId)
    : pending.slice(0, 1);
  if (wanted.length === 0) {
    await recordOk();
    return { videos: [], done: true };
  }
  for (const short of wanted) {
    const already = await sql<{ video_id: string }>(
      "select video_id from youtube_uploads where topic_id = $1",
      [short.topicId],
    );
    if (already[0]?.video_id) {
      videos.push({ title: short.title, videoId: already[0].video_id });
      continue;
    }
    const file = await readMedia(short.file);
    const status: Record<string, unknown> = {
      privacyStatus: "public",
      selfDeclaredMadeForKids: false,
    };
    const videoId = await uploadResumableVideo(
      token,
      file,
      {
        title: short.title.slice(0, 100),
        description: `${short.script}\n\n${VIDEO_DISCLOSURE}`.slice(0, 4900),
        tags: short.tags,
        categoryId: "27",
      },
      status,
    );
    try {
      const thumb = await readMedia(short.thumb);
      await setThumbnail(token, videoId, thumb);
    } catch {
      /* thumbnail is optional */
    }
    try {
      await addToNamedPlaylist(token, short.playlist, videoId);
    } catch {
      /* playlist attach is optional after a successful upload */
    }
    await sql(
      "insert into youtube_uploads (topic_id, video_id, title) values ($1, $2, $3) on conflict (topic_id) do update set video_id = excluded.video_id, title = excluded.title, uploaded_at = now()",
      [short.topicId, videoId, short.title],
    );
    videos.push({ title: short.title, videoId });
    if (short.topicId === "ballpoint-pen") {
      try {
        const again = (await ytGet("channels?part=id,brandingSettings&mine=true", token)) as {
          items?: { id: string; brandingSettings?: { channel?: Record<string, string>; image?: unknown } }[];
        };
        const ch = again.items?.[0];
        if (ch?.id) {
          await ytPut("channels?part=brandingSettings", token, {
            id: ch.id,
            brandingSettings: {
              image: ch.brandingSettings?.image,
              channel: {
                ...(ch.brandingSettings?.channel ?? {}),
                title: ch.brandingSettings?.channel?.title || "Ai Automation",
                description: CHANNEL_ABOUT,
                keywords: CHANNEL_KEYWORDS,
                defaultLanguage: "en",
                country: "US",
                unsubscribedTrailer: videoId,
              },
            },
          });
        }
      } catch {
        /* trailer is optional */
      }
    }
  }
  const left = pending.filter((item) => !wanted.some((w) => w.topicId === item.topicId));
  await recordOk();
  return { videos, done: left.length === 0 };
}

export { recordError };
