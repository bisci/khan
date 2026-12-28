"use client";

import { useEffect, useState } from "react";

export function AutoFirstRun({ run }: { run: boolean }) {
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!run) return;
    if (sessionStorage.getItem("simply-how-first-run-v3") === "1") return;
    sessionStorage.setItem("simply-how-first-run-v3", "1");
    setNote("Full channel ready: optimize, banner, pehli Shorts…");
    void (async () => {
      const json = { accept: "application/json" as const };
      await fetch("/api/youtube/optimize", { method: "POST", headers: json, credentials: "same-origin" });
      const pen = await fetch("/api/youtube/publish-first", {
        method: "POST",
        headers: { ...json, "content-type": "application/x-www-form-urlencoded" },
        credentials: "same-origin",
        body: "topic=ballpoint-pen",
      });
      const penBody = (await pen.json().catch(() => ({}))) as { ok?: boolean };
      if (!penBody.ok) {
        window.location.replace("/?uploaded=fail&why=youtube");
        return;
      }
      await fetch("/api/youtube/publish-first", {
        method: "POST",
        headers: { ...json, "content-type": "application/x-www-form-urlencoded" },
        credentials: "same-origin",
        body: "topic=zipper",
      });
      window.location.replace("/?uploaded=1");
    })();
  }, [run]);
  if (!run && !note) return null;
  return <p className="status">{note || "Channel ready chal raha hai…"}</p>;
}
