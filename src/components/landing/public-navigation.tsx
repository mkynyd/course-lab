"use client";

import { useLayoutEffect, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { SAMPLE_CHANGE } from "./demos/photoelectric-data";

type Push = (href: string, options?: { scroll?: boolean }) => void;
const prefersStill = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
let activeTransition: ViewTransition | undefined;
let arrival: { path: string; hash: string; finish: () => void } | undefined;

function moveTo(hash: string) {
  const target = hash ? document.getElementById(hash.slice(1)) : null;
  if (target) {
    if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: prefersStill() ? "instant" : "smooth", block: "start" });
  } else {
    window.scrollTo({ top: 0, behavior: prefersStill() ? "instant" : "smooth" });
  }
}

// Keep router history and prefetch. A route transition ends when its destination
// commits, independently of the time required to fetch the next route.
export function navigatePublic(href: string, push: Push) {
  const url = new URL(href, location.href);
  if (url.origin !== location.origin) { push(href); return; }
  if (url.pathname === location.pathname) {
    if (url.href !== location.href) history.pushState(null, "", url);
    window.dispatchEvent(new Event(SAMPLE_CHANGE));
    moveTo(url.hash);
    return;
  }

  arrival?.finish();
  const navigate = () => new Promise<void>((resolve) => {
    const pending = { path: url.pathname, hash: url.hash, finish: resolve };
    arrival = pending;
    push(url.pathname + url.search + url.hash, { scroll: !url.hash });
    // Redirects and cancelled navigations must also release the snapshot.
    const timer = window.setTimeout(() => {
      resolve();
    }, 2500);
    pending.finish = () => { clearTimeout(timer); resolve(); };
  });
  if (!prefersStill() && document.startViewTransition) {
    document.documentElement.dataset.publicTransition = "";
    const transition = document.startViewTransition(navigate);
    activeTransition = transition;
    void transition.finished.finally(() => {
      if (activeTransition === transition) {
        delete document.documentElement.dataset.publicTransition;
        activeTransition = undefined;
      }
    });
  } else {
    void navigate();
  }
}

export function PublicNavigation() {
  const pathname = usePathname();
  const router = useRouter();
  useLayoutEffect(() => {
    const pending = arrival;
    if (!pending) return;
    arrival = undefined;
    pending.finish();
    if (pending.path === pathname && pending.hash) {
      window.scrollTo({ top: 0, behavior: "instant" });
      requestAnimationFrame(() => moveTo(pending.hash));
    }
    if (!document.startViewTransition && !prefersStill()) {
      document.body.animate([{ opacity: .75, translate: "0 9px" }, { opacity: 1, translate: "0 0" }],
        { duration: 240, easing: "cubic-bezier(.2,.75,.2,1)" });
    }
  }, [pathname]);

  useEffect(() => {
    function follow(event: MouseEvent) {
      if (!document.querySelector("[data-public-surface]")) return;
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self") || link.origin !== location.origin) return;
      event.preventDefault();
      navigatePublic(link.href, router.push);
    }
    document.addEventListener("click", follow, true);
    return () => document.removeEventListener("click", follow, true);
  }, [pathname, router]);
  return null;
}
