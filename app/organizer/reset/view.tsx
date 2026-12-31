"use client";

import { useEffect, useRef, useState } from "react";
import { signOutOrganizer } from "@/app/login/actions";
import { resetTournamentAction } from "@/app/organizer/actions";
import { Badge, Button, IconButton, InlineMessage, LinkButton, UiIcon } from "@/app/organizer/setup-ui";
import { useSave } from "@/app/organizer/use-save";
import { resetOptions, type ResetKind } from "@/src/tournament/reset-options";
import type { loadResetSummary } from "@/src/tournament/resets";
import { stageLabels } from "@/src/tournament/stage-labels";
import styles from "./reset.module.css";

type Summary = NonNullable<Awaited<ReturnType<typeof loadResetSummary>>>;

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** The saved data that this reset deletes, in numbers. */
function describeLoss(kind: ResetKind, summary: Summary) {
  const parts = [plural(summary.matches, "match", "matches"), plural(summary.results, "saved result", "saved results")];
  if (kind === "teams" || kind === "everything") parts.unshift(plural(summary.teams, "team", "teams"));
  if (kind === "everything") parts.push(plural(summary.courts, "court", "courts"));
  return `This deletes ${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}.`;
}

export function ResetView({ summary }: { summary: Summary | null }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<ResetKind | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const selected = resetOptions.find((option) => option.kind === kind);
  const { pending, save } = useSave("Could not confirm that the reset was carried out. Check the connection and reload before trying again.", () => {
    setDone(selected?.done ?? null);
    setKind(null);
  }, setFailure);

  // The dialog needs its content before it opens. It closes itself if the tournament disappeared meanwhile.
  const open = Boolean(selected && summary);
  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    dialog?.showModal();
    cancelRef.current?.focus();
    return () => dialog?.close();
  }, [open]);
  useEffect(() => { if (done) doneRef.current?.focus(); }, [done]);
  // Confirm loses the focus while it is disabled.
  useEffect(() => { if (failure && !pending) cancelRef.current?.focus(); }, [failure, pending]);

  function choose(next: ResetKind) {
    setKind(next);
    setFailure(null);
    setDone(null);
  }

  return <main className="setup-main">
    <div className="setup-shell">
      <div className="topbar">
        <div className="brand-mark" aria-hidden="true">VM</div>
        <div className="brand-copy"><strong>Volleyball Tournament Manager</strong><span>Organizer</span></div>
        <form action={signOutOrganizer} className="setup-signout"><IconButton label="Sign out" tooltip="Sign out" type="submit"><UiIcon name="logout" /></IconButton></form>
      </div>
      <header className="page-head">
        <div><p className="page-head__eyebrow">Reset</p><h1>{summary?.name ?? "No current tournament"}</h1><p>{summary ? "Start again from preparation. Deleted data cannot be recovered." : "There is nothing to reset."}</p></div>
        {summary && <Badge tone={summary.currentStage === "setup" ? "warning" : "success"}>{stageLabels[summary.currentStage]}</Badge>}
      </header>
      <div className={styles.content}>
        {done && <div ref={doneRef} tabIndex={-1} className={styles.done}><InlineMessage tone="success">{done}</InlineMessage></div>}
        {failure && !open && <InlineMessage tone="danger">{failure}</InlineMessage>}
        {summary && <ul className={styles.options} aria-label="Reset options">{resetOptions.map((option) => <li key={option.kind}>
          <div><h2>{option.title}</h2><p><strong>Deletes:</strong> {option.clears}</p><p><strong>Keeps:</strong> {option.keeps}</p></div>
          <Button type="button" className={styles.reset} aria-haspopup="dialog" onClick={() => choose(option.kind)}>{option.action}</Button>
        </li>)}</ul>}
        <LinkButton href="/organizer">Tournament setup</LinkButton>
      </div>
    </div>
    <dialog ref={dialogRef} className={styles.dialog} aria-labelledby="reset-dialog-title" aria-describedby="reset-dialog-copy" onCancel={(event) => { if (pending) event.preventDefault(); }} onClose={() => {
      setKind(null);
      // Browsers close on a second Escape even while saving. A failure that arrives later is then shown on the page.
      if (!pending) setFailure(null);
    }}>
      {selected && summary && <>
        <h2 id="reset-dialog-title">{selected.action}?</h2>
        <div id="reset-dialog-copy">
          <p>{describeLoss(selected.kind, summary)} It cannot be undone.</p>
          <p><strong>Deletes:</strong> {selected.clears}</p>
          <p><strong>Keeps:</strong> {selected.keeps}</p>
          <p>{summary.currentStage === "finalized" ? "Spectators with an open page keep seeing the final result until they refresh it." : "Spectators see the change on their next check."}</p>
        </div>
        {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
        <div className={styles.dialogActions}>
          <Button ref={cancelRef} type="button" disabled={pending} onClick={() => setKind(null)}>Cancel</Button>
          <Button type="button" variant="danger" disabled={pending} onClick={() => save(() => resetTournamentAction(selected.kind, summary.id, true))}>{pending ? "Resetting…" : selected.action}</Button>
        </div>
      </>}
    </dialog>
  </main>;
}
