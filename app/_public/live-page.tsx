"use client";

import { Component, useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Button, InlineMessage } from "@/app/organizer/setup-ui";
import type { PublicSnapshot } from "@/src/tournament/public-data";
import type { PublicSection } from "@/src/tournament/public-sections";
import { pageHeadingId, PublicShell } from "./shell";
import { usePublicData } from "./use-public-data";
import styles from "./public.module.css";

const timeFormat = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" } as const;
const never = () => () => {};

/** Local time of the visitor. The server does not know their time zone, so it is filled in by the browser. */
function LocalTime({ value }: { value: string }) {
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  return <time dateTime={value}>{inBrowser ? new Intl.DateTimeFormat("en-GB", timeFormat).format(new Date(value)) : "…"}</time>;
}

function Content<T>({ data, render }: { data: T; render: (data: T) => ReactNode }) {
  return render(data);
}

/** Keeps the page frame and Refresh usable if an answer cannot be shown, for example from a newer version of the app. */
class ContentBoundary extends Component<{ checkedAt: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(previous: { checkedAt: string }) {
    if (this.state.failed && previous.checkedAt !== this.props.checkedAt) this.setState({ failed: false });
  }
  render() {
    return this.state.failed ? <InlineMessage tone="danger">This page could not be shown. Reload it in your browser.</InlineMessage> : this.props.children;
  }
}

/** A public page that updates itself. `children` renders the data of the current tournament. */
export function LivePage<S extends PublicSection>({ section, initial, children }: {
  section: S;
  initial: PublicSnapshot<S> | null;
  children: (data: NonNullable<PublicSnapshot<S>["data"]>) => ReactNode;
}) {
  const { snapshot, failed, checking, finalized, check } = usePublicData(section, initial);
  // An update can remove the focused control, for example after a reset. Focus then moves to the page heading.
  const focused = useRef<Element | null>(null);
  useEffect(() => {
    if (focused.current && !focused.current.isConnected) {
      focused.current = null;
      document.getElementById(pageHeadingId)?.focus({ preventScroll: true });
    }
  }, [snapshot]);
  const status = <div className={styles.status}>
    <p>
      <span>{snapshot ? <>Last checked: <LocalTime value={snapshot.checkedAt} /></> : "Not loaded yet"}</span>
      <small>{finalized ? "The tournament is finalized, so automatic checks have stopped. Use Refresh to check again." : "Checks for updates about every 5 minutes."}</small>
    </p>
    {/* Not disabled while checking, because that would drop the keyboard focus. */}
    <Button type="button" aria-disabled={checking} onClick={() => { if (!checking) void check(); }}>{checking ? "Checking…" : "Refresh"}</Button>
    {failed && <div className={styles.statusMessage}>{snapshot
      ? <InlineMessage>The latest check failed, so this page may be out of date. It shows the data from the last successful check.</InlineMessage>
      : <InlineMessage tone="danger">This page could not be loaded. Use Refresh to try again.</InlineMessage>}</div>}
  </div>;
  return <PublicShell section={section} tournament={snapshot?.tournament} status={status}>
    {snapshot && <div onFocus={(event) => { focused.current = event.target; }} onBlur={() => { focused.current = null; }}>
      {snapshot.data
        ? <ContentBoundary checkedAt={snapshot.checkedAt}><Content data={snapshot.data} render={children} /></ContentBoundary>
        : <p className={styles.empty}>There is no current tournament.</p>}
    </div>}
  </PublicShell>;
}
