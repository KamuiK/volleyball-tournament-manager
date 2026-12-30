"use client";

import { useEffect, useRef, useState } from "react";
import { Button, InlineConfirm, InlineMessage } from "@/app/organizer/setup-ui";
import { useSave } from "@/app/organizer/use-save";
import type { ActionResult } from "@/src/tournament/setup";
import styles from "./matches.module.css";

/** A one-way stage change: what still blocks it, then a button with an inline confirmation. */
export function StageTransition({ id, blockersLabel, blockers, label, pendingLabel, consequence, unconfirmedMessage, headingId, action }: {
  id: string;
  blockersLabel: string;
  blockers: string[];
  label: string;
  pendingLabel: string;
  consequence: string;
  unconfirmedMessage: string;
  /** Receives focus after success, because this control disappears. */
  headingId: string;
  /** Null while the change is blocked. */
  action: (() => Promise<ActionResult>) | null;
}) {
  const confirmRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLDivElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const { pending, save } = useSave(unconfirmedMessage, () => document.getElementById(headingId)?.focus(), setFailure);

  useEffect(() => { if (confirming) confirmRef.current?.querySelector("button")?.focus(); }, [confirming]);

  function start() {
    if (!action) return;
    setConfirming(false);
    save(action);
  }

  return <div className={styles.semifinals}>
    {blockers.length > 0 && <div className={styles.blockers}>
      <p id={`${id}-blockers`}>{blockersLabel}</p>
      <ul aria-labelledby={`${id}-blockers`}>{blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul>
    </div>}
    {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
    {confirming && action
      ? <div ref={confirmRef}><InlineConfirm
        title={label.toLowerCase()}
        consequence={consequence}
        onCancel={() => { setConfirming(false); requestAnimationFrame(() => startRef.current?.querySelector("button")?.focus()); }}
        onConfirm={start}
      /></div>
      : <div ref={startRef}><Button variant="primary" type="button" disabled={!action || pending} onClick={() => setConfirming(true)}>{pending ? pendingLabel : label}</Button></div>}
  </div>;
}
