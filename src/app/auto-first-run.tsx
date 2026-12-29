"use client";

import { useEffect, useState } from "react";

export function AutoFirstRun({ run }: { run: boolean }) {
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!run) return;
    const key = "simply-how-next-short-v1";
    if (sessionStorage.getItem(key) === "1") return;
    sessionStorage.setItem(key, "1");
    setNote("Channel set + agli Short upload…");
    void (async () => {
      const json = { accept: "application/json" as const };
      await fetch("/api/youtube/optimize", { method: "POST", headers: json, credentials: "same-origin" });
      const res = await fetch("/api/youtube/publish-first", {
        method: "POST",
        headers: json,
        credentials: "same-origin",
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean };
      window.location.replace(body.ok ? "/?uploaded=1" : "/?uploaded=fail&why=youtube");
    })();
  }, [run]);
  if (!run && !note) return null;
  return <p className="status">{note || "Channel set ho raha hai…"}</p>;
}
