"use client";

import { useEffect, useRef, useState } from "react";
import { startFinalStageAction } from "@/app/organizer/actions";
import { Button, InlineConfirm, InlineMessage } from "@/app/organizer/setup-ui";
import { useSave } from "@/app/organizer/use-save";
import type { getFinalStatus } from "@/src/tournament/bracket";
import styles from "@/app/organizer/group-matches/group-matches.module.css";

export function StartFinal({ blockers, finalists }: ReturnType<typeof getFinalStatus>) {
  const confirmRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLDivElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // This control disappears after a successful start, so focus moves to the section heading.
  const { pending, save } = useSave(
    "Could not confirm that the final stage was started. Check the connection and reload before trying again.",
    () => document.getElementById("final-heading")?.focus(),
    setFailure
  );

  useEffect(() => { if (confirming) confirmRef.current?.querySelector("button")?.focus(); }, [confirming]);

  function start() {
    if (!finalists) return;
    setConfirming(false);
    save(() => startFinalStageAction(finalists.map((team) => team.teamId)));
  }

  return <div className={styles.semifinals}>
    {blockers.length > 0 && <div className={styles.blockers}>
      <p id="final-blockers">Before the final stage can start:</p>
      <ul aria-labelledby="final-blockers">{blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul>
    </div>}
    {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
    {confirming && finalists
      ? <div ref={confirmRef}><InlineConfirm
        title="start final stage"
        consequence={`Start the final stage with ${finalists[0].teamName} vs ${finalists[1].teamName} in the final? Both semifinal results are locked. The semifinals cannot be reopened.`}
        onCancel={() => { setConfirming(false); requestAnimationFrame(() => startRef.current?.querySelector("button")?.focus()); }}
        onConfirm={start}
      /></div>
      : <div ref={startRef}><Button variant="primary" type="button" disabled={!finalists || pending} onClick={() => setConfirming(true)}>{pending ? "Starting…" : "Start final stage"}</Button></div>}
  </div>;
}
