"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicSnapshot } from "@/src/tournament/public-data";
import type { PublicSection } from "@/src/tournament/public-sections";

export const checkInterval = 5 * 60_000;
export const checkTimeout = 20_000;
/** A page restored by back or forward navigation can carry data older than this, so it checks at once. */
const freshFor = 30_000;

/**
 * Keeps the data of one public page current: about every 5 minutes while the page is visible, on return to it, and
 * on demand (FR-10). Once the tournament is finalized, only on demand (D-36). A failed check keeps the last data. Updating in place keeps scroll, focus, and filters.
 */
export function usePublicData<S extends PublicSection>(section: S, initial: PublicSnapshot<S> | null) {
  const [snapshot, setSnapshot] = useState(initial);
  const [failed, setFailed] = useState(initial === null);
  const [checking, setChecking] = useState(false);
  const request = useRef<AbortController | null>(null);

  // Following the link of the open page renders it again on the server, with newer initial data.
  const [seenInitial, setSeenInitial] = useState(initial);
  if (initial !== seenInitial) {
    setSeenInitial(initial);
    if (!initial) setFailed(true);
    else if (!snapshot || initial.checkedAt > snapshot.checkedAt) {
      setSnapshot(initial);
      setFailed(false);
    }
  }

  const check = useCallback(async () => {
    // A request that was suspended in the background may never finish, so a new check always replaces it.
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), checkTimeout);
    setChecking(true);
    let next: PublicSnapshot<S> | null = null;
    try {
      const response = await fetch(`/api/public/${section}`, { cache: "no-store", signal: controller.signal });
      if (response.ok) next = await response.json() as PublicSnapshot<S>;
    } catch {
      // Offline, timed out, or replaced by a newer check.
    }
    clearTimeout(timeout);
    if (request.current !== controller) return;
    request.current = null;
    if (next) setSnapshot(next);
    setFailed(!next);
    setChecking(false);
  }, [section]);

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, []);

  // Finalized data needs no automatic check, however old it is.
  const initialCheckedAt = useRef(initial?.tournament?.stage === "finalized" ? undefined : initial?.checkedAt);
  useEffect(() => {
    const checkedAt = initialCheckedAt.current;
    if (checkedAt && Math.abs(Date.now() - Date.parse(checkedAt)) > freshFor) void check();
  }, [check]);

  const finalized = snapshot?.tournament?.stage === "finalized";
  useEffect(() => {
    if (finalized) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      clearInterval(timer);
      if (document.visibilityState === "visible") timer = setInterval(() => void check(), checkInterval);
    };
    const onVisibilityChange = () => {
      start();
      if (document.visibilityState === "visible") void check();
    };
    // Restored from the browser's back/forward cache.
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) void check(); };
    start();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [check, finalized]);

  return { snapshot, failed, checking, finalized, check };
}
