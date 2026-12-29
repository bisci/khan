"use client";

import { useEffect, useState } from "react";

export function AutoFirstRun({ run }: { run: boolean }) {
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!run) return;
    if (sessionStorage.getItem("simply-how-one-short") === "1") return;
    sessionStorage.setItem("simply-how-one-short", "1");
    setNote("Sirf pehli Short (pen) upload ho rahi hai…");
    void (async () => {
      const json = { accept: "application/json" as const };
      await fetch("/api/youtube/optimize", { method: "POST", headers: json, credentials: "same-origin" });
      const res = await fetch("/api/youtube/publish-first", {
        method: "POST",
        headers: { ...json, "content-type": "application/x-www-form-urlencoded" },
        credentials: "same-origin",
        body: "topic=ballpoint-pen",
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean };
      window.location.replace(body.ok ? "/?uploaded=1" : "/?uploaded=fail&why=youtube");
    })();
  }, [run]);
  if (!run && !note) return null;
  return <p className="status">{note || "Pehli Short upload…"}</p>;
}
