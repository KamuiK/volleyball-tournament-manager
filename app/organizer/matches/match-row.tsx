"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { assignMatchToCourtAction, moveMatchToCourtAction, removeMatchAssignmentAction } from "@/app/organizer/actions";
import { Badge, Button, InlineConfirm, InlineMessage, RowState, UiIcon } from "@/app/organizer/setup-ui";
import type { loadGroupMatches } from "@/src/tournament/group-matches";
import { countSetsWon } from "@/src/tournament/group-scoring";
import { ForfeitForm } from "./forfeit-form";
import { ResultForm } from "./result-form";
import styles from "./matches.module.css";

type GroupMatchesData = NonNullable<Awaited<ReturnType<typeof loadGroupMatches>>>;
type GroupMatch = Omit<GroupMatchesData["rounds"][number]["matches"][number], "sequence" | "group"> & (
  | { group: string; knockoutLabel?: undefined }
  /** Knockout matches show their place in the bracket instead of a group. */
  | { group?: undefined; knockoutLabel: string }
);
type Court = Pick<GroupMatchesData["courts"][number], "id" | "name" | "occupied">;
type SaveResult = Awaited<ReturnType<typeof assignMatchToCourtAction>>;

export function MatchRow({ match, courts, canAssign }: { match: GroupMatch; courts: Court[]; canAssign: boolean }) {
  const router = useRouter();
  const savedCourtId = match.assignment?.active ? match.assignment.courtId : "";
  // The optimistic value falls back to the saved court when the save ends, so a failed save reverts the select.
  const [courtId, setOptimisticCourtId] = useOptimistic(savedCourtId);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<SaveResult | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [resultForm, setResultForm] = useState<"scores" | "forfeit" | null>(null);
  const [resultSaved, setResultSaved] = useState(false);
  const [resultNotice, setResultNotice] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const selectRef = useRef<HTMLSelectElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const failedAvailabilityRef = useRef<string | null>(null);
  const resultButtonRef = useRef<HTMLSpanElement>(null);
  const restoreResultFocusRef = useRef(false);

  const matchName = `${match.homeTeamName} vs ${match.awayTeamName}`;
  const completed = match.resultType !== "unplayed";
  const editable = canAssign && !completed;
  const setsWon = match.sets && countSetsWon(match.sets);
  const selectId = `court-${match.id}`;
  const errorId = `court-error-${match.id}`;
  const noCourtAvailable = savedCourtId === "" && courts.every((court) => court.occupied);
  const failed = result?.ok === false;
  const availability = `${savedCourtId}|${courts.map((court) => `${court.id}:${court.occupied}`).join("|")}`;

  // Keep a failure through its own refresh, then clear it once assignments change, because it may no longer be true.
  useEffect(() => {
    if (pending || !failed) failedAvailabilityRef.current = null;
    else if (failedAvailabilityRef.current === null) failedAvailabilityRef.current = availability;
    else if (failedAvailabilityRef.current !== availability) setResult(null);
  }, [pending, failed, availability]);

  useEffect(() => {
    if (confirmRemove) confirmRef.current?.querySelector("button")?.focus();
  }, [confirmRemove]);

  useEffect(() => {
    if (resultForm || !restoreResultFocusRef.current) return;
    restoreResultFocusRef.current = false;
    resultButtonRef.current?.querySelector("button")?.focus();
  }, [resultForm]);

  function closeResultForm(saved: boolean, notice?: string) {
    restoreResultFocusRef.current = true;
    setResultForm(null);
    setResultSaved(saved);
    setResultNotice(notice ?? null);
    if (saved) setResult(null);
  }

  function save(nextCourtId: string, unconfirmedMessage: string, action: () => Promise<SaveResult>) {
    if (inFlightRef.current || pending) return;
    inFlightRef.current = true;
    setConfirmRemove(false);
    setResult(null);
    setResultSaved(false);
    startTransition(async () => {
      setOptimisticCourtId(nextCourtId);
      try {
        const saved = await action();
        setResult(saved);
        // A rejected change usually means this page is out of date. Successful actions revalidate it themselves.
        if (!saved.ok) router.refresh();
      } catch {
        setResult({ ok: false, message: unconfirmedMessage });
      } finally {
        inFlightRef.current = false;
      }
    });
  }

  function chooseCourt(nextCourtId: string) {
    const court = courts.find((item) => item.id === nextCourtId);
    if (!court || nextCourtId === savedCourtId) return;
    save(
      nextCourtId,
      `Could not confirm that match ${matchName} was saved on court “${court.name}”. Check the connection and reload before trying again.`,
      () => savedCourtId ? moveMatchToCourtAction(match.id, nextCourtId) : assignMatchToCourtAction(match.id, nextCourtId)
    );
  }

  function removeAssignment() {
    save(
      "",
      `Could not confirm that match ${matchName} was removed from court “${match.assignment?.courtName}”. Check the connection and reload before trying again.`,
      () => removeMatchAssignmentAction(match.id)
    );
    // The confirmation and Remove button disappear, so keep keyboard focus in the row.
    selectRef.current?.focus();
  }

  return <li className={styles.matchRow}>
    <span className={styles.teams}><span>{match.homeTeamName}</span><span className={styles.vs}>vs</span><span>{match.awayTeamName}</span></span>
    {match.knockoutLabel ? <span className={`${styles.groupBadge} ${styles.knockoutBadge}`}>{match.knockoutLabel}</span> : <span className={`${styles.groupBadge} ${match.group === "Group B" ? styles.groupB : styles.groupA}`}><span className="sr-only">Group </span>{match.group === "Group B" ? "B" : "A"}</span>}
    <span className={styles.state}>
      {match.resultType === "normal" && <Badge>Completed</Badge>}
      {match.resultType === "forfeit" && <Badge tone="warning">Forfeit</Badge>}
      {editable && (result
        ? <RowState state={result.ok ? "saved" : "failed"}>{result.ok ? "Saved" : "Failed"}</RowState>
        : pending && <RowState state="saving">Saving…</RowState>)}
      {completed && resultSaved && <RowState state="saved">Saved</RowState>}
    </span>
    {editable ? <div className={styles.court}>
      <label htmlFor={selectId} className={styles.courtLabel}>Court<span className="sr-only"> for {matchName}</span></label>
      <div className="select-wrap">
        <select
          ref={selectRef}
          id={selectId}
          value={courtId}
          disabled={noCourtAvailable}
          aria-busy={pending}
          aria-invalid={failed || undefined}
          aria-describedby={failed ? errorId : undefined}
          onChange={(event) => chooseCourt(event.target.value)}
        >
          {courtId === "" && <option value="">{courts.length === 0 ? "No courts" : noCourtAvailable ? "No free court" : "Unassigned"}</option>}
          {courts.map((court) => {
            const taken = court.occupied && court.id !== savedCourtId;
            return <option key={court.id} value={court.id} disabled={taken || (pending && court.id !== courtId)}>{court.name}{taken ? " (occupied)" : ""}</option>;
          })}
        </select>
        <UiIcon name="chevron" size={16} />
      </div>
    </div> : <div className={styles.outcome}>
      {match.sets && setsWon && <span>
        <strong><span className="sr-only">Result: </span>{setsWon.home}–{setsWon.away}{setsWon.home === setsWon.away && " draw"}</strong> {match.sets.map((set) => `${set.homePoints}–${set.awayPoints}`).join(", ")}
      </span>}
      {match.assignment && <span className={styles.courtName}><span className="sr-only">Court: </span>{match.assignment.courtName}</span>}
    </div>}
    <div className={styles.actions}>
      {canAssign && !resultForm && <span ref={resultButtonRef}><Button variant="small" type="button" aria-label={`${completed ? "Correct" : "Enter"} result for ${matchName}`} onClick={() => { setResultSaved(false); setResultNotice(null); setResultForm("scores"); }}>{completed ? "Correct" : "Result"}</Button></span>}
      {editable && savedCourtId !== "" && !confirmRemove && <Button variant="small" className={styles.remove} type="button" disabled={pending} aria-label={`Remove ${matchName} from court ${match.assignment?.courtName}`} onClick={() => setConfirmRemove(true)}>Remove</Button>}
    </div>
    {resultNotice && <div className={styles.feedback}><InlineMessage>{resultNotice}</InlineMessage></div>}
    {editable && confirmRemove && savedCourtId !== "" && <div ref={confirmRef} className={styles.feedback}><InlineConfirm
      title={`remove ${matchName} from court ${match.assignment?.courtName}`}
      consequence={`Remove match ${matchName} from court “${match.assignment?.courtName}”? The court becomes free and the match leaves the public upcoming games.`}
      onCancel={() => { setConfirmRemove(false); selectRef.current?.focus(); }}
      onConfirm={removeAssignment}
    /></div>}
    {result?.ok === false && <div className={styles.feedback}><InlineMessage id={errorId} tone="danger">{result.message}</InlineMessage></div>}
    {resultForm === "scores" && <div className={styles.feedback}><ResultForm
      matchId={match.id}
      homeTeamName={match.homeTeamName}
      awayTeamName={match.awayTeamName}
      savedSets={match.sets}
      savedForfeit={match.resultType === "forfeit"}
      knockout={match.knockoutLabel !== undefined}
      open={canAssign}
      onSaved={(notice) => closeResultForm(true, notice)}
      onCancel={() => closeResultForm(false)}
      onForfeit={() => setResultForm("forfeit")}
    /></div>}
    {resultForm === "forfeit" && <div className={styles.feedback}><ForfeitForm
      matchId={match.id}
      homeTeamName={match.homeTeamName}
      awayTeamName={match.awayTeamName}
      savedSets={match.sets}
      open={canAssign}
      onSaved={(notice) => closeResultForm(true, notice)}
      onCancel={() => closeResultForm(false)}
      onEnterScores={() => setResultForm("scores")}
    /></div>}
  </li>;
}
