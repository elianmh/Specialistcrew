/**
 * PageTracker — mounts once inside the router, fires a page_view event
 * on every route change. Zero UI output.
 */
import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { trackEvent } from "../hooks/useTrack";

export default function PageTracker() {
  const [location] = useLocation();
  const first = useRef(true);

  useEffect(() => {
    // Use a tiny timeout so the page title has time to update
    const t = setTimeout(() => {
      trackEvent("page_view", {
        title:  document.title,
        path:   location,
      });
      first.current = false;
    }, 50);
    return () => clearTimeout(t);
  }, [location]);

  return null;
}
