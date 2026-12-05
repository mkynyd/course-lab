"use client";

import { useEffect } from "react";

function waitForImages(surface: Element) {
  return Promise.all(
    Array.from(surface.querySelectorAll("img")).map((image) => {
      if (image.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        image.addEventListener("load", () => resolve(), { once: true });
        image.addEventListener("error", () => resolve(), { once: true });
      });
    })
  );
}

function waitForMermaid(surface: Element) {
  return new Promise<void>((resolve) => {
    const check = () => {
      if (!surface.querySelector('[data-render-state="pending"]')) {
        resolve();
        return;
      }
      window.setTimeout(check, 50);
    };
    check();
  });
}

export function ExportReadyMarker() {
  useEffect(() => {
    const surface = document.querySelector("[data-export-print]");
    if (!surface) return;
    let cancelled = false;
    delete document.documentElement.dataset.exportReady;
    void (async () => {
      await document.fonts?.ready;
      await waitForImages(surface);
      await waitForMermaid(surface);
      if (!cancelled) {
        document.documentElement.dataset.exportReady = "true";
      }
    })();
    return () => {
      cancelled = true;
      delete document.documentElement.dataset.exportReady;
    };
  }, []);

  return null;
}
