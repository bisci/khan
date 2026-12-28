"use client";

import { useEffect, useState } from "react";

export function AutoFirstRun({ run }: { run: boolean }) {
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!run) return;
    if (sessionStorage.getItem("simply-how-first-run-v2") === "1") return;
    sessionStorage.setItem("simply-how-first-run-v2", "1");
    setNote("Optimize aur pehli Short upload chal rahi hai…");
    void (async () => {
      const headers = { accept: "application/json" };
      await fetch("/api/youtube/optimize", { method: "POST", headers, credentials: "same-origin" });
      const pen = await fetch("/api/youtube/publish-first", {
        method: "POST",
        headers: { ...headers, "content-type": "application/x-www-form-urlencoded" },
        credentials: "same-origin",
        body: "topic=ballpoint-pen",
      });
      const body = (await pen.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      window.location.replace(body.ok ? "/?uploaded=1" : `/?uploaded=fail&why=youtube`);
    })();
  }, [run]);
  if (!run && !note) return null;
  return <p className="status">{note || "Channel optimize aur pehli Shorts upload abhi khud chal rahi hain…"}</p>;
}
