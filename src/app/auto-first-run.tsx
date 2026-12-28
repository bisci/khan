"use client";

import { useEffect, useState } from "react";

export function AutoFirstRun({ run }: { run: boolean }) {
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!run) return;
    if (sessionStorage.getItem("simply-how-first-run-v4") === "1") return;
    sessionStorage.setItem("simply-how-first-run-v4", "1");
    setNote("Aaj ki Shorts upload ho rahi hain…");
    void (async () => {
      const json = { accept: "application/json" as const };
      await fetch("/api/youtube/optimize", { method: "POST", headers: json, credentials: "same-origin" });
      for (let i = 0; i < 8; i += 1) {
        const res = await fetch("/api/youtube/publish-first", {
          method: "POST",
          headers: json,
          credentials: "same-origin",
        });
        const body = (await res.json().catch(() => ({}))) as { ok?: boolean; done?: boolean };
        if (!body.ok) {
          window.location.replace("/?uploaded=fail&why=youtube");
          return;
        }
        if (body.done) break;
      }
      window.location.replace("/?uploaded=1");
    })();
  }, [run]);
  if (!run && !note) return null;
  return <p className="status">{note || "Shorts upload chal raha hai…"}</p>;
}
