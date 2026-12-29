"use client";

import { useEffect } from "react";

export function DevicePoller() {
  useEffect(() => {
    const id = setInterval(() => {
      void fetch("/api/youtube/device-poll", { method: "POST", credentials: "same-origin" })
        .then((res) => res.json())
        .then((body: { status?: string }) => {
          if (body.status === "ok") window.location.href = "/";
        })
        .catch(() => undefined);
    }, 4000);
    return () => clearInterval(id);
  }, []);
  return null;
}
