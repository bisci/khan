"use client";

import { useEffect, useRef } from "react";

export function AutoFirstRun({ run }: { run: boolean }) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!run) return;
    if (sessionStorage.getItem("simply-how-first-run") === "1") return;
    sessionStorage.setItem("simply-how-first-run", "1");
    form.current?.requestSubmit();
  }, [run]);
  if (!run) return null;
  return (
    <form ref={form} action="/api/youtube/publish-first" method="post">
      <p className="status">Channel optimize aur pehli Shorts upload abhi khud chal rahi hain…</p>
    </form>
  );
}
