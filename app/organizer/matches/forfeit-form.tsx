"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { saveForfeitAction } from "@/app/organizer/actions";
import { Button, InlineConfirm, InlineMessage } from "@/app/organizer/setup-ui";
import { useSave } from "@/app/organizer/use-save";
import { formatScore, type SetScore } from "@/src/tournament/group-scoring";
import styles from "./matches.module.css";

/** Records which team forfeits. It is separate from set scores, because the score is always 21–0, 21–0. */
export function ForfeitForm({ matchId, homeTeamName, awayTeamName, savedSets, open, onSaved, onCancel, onEnterScores }: {
  matchId: string;
  homeTeamName: string;
  awayTeamName: string;
  savedSets: SetScore[] | null;
  /** False once the stage is locked. */
  open: boolean;
  onSaved: (notice?: string) => void;
  onCancel: () => void;
  onEnterScores: () => void;
}) {
  const [side, setSide] = useState<"home" | "away" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const matchName = `${homeTeamName} vs ${awayTeamName}`;
  const { pending, save } = useSave(`Could not confirm that the forfeit of ${matchName} was saved. Check the connection and try again.`, onSaved, setFailure);
  const [loser, winner] = side === "home" ? [homeTeamName, awayTeamName] : [awayTeamName, homeTeamName];

  useEffect(() => { formRef.current?.querySelector("input")?.focus(); }, []);
  useEffect(() => { if (confirming) confirmRef.current?.querySelector("button")?.focus(); }, [confirming]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || !open) return;
    if (!side) {
      setFailure("Choose the team that forfeits.");
      formRef.current?.querySelector("input")?.focus();
      return;
    }
    setFailure(null);
    setConfirming(true);
  }

  function saveForfeit() {
    if (!side) return;
    setConfirming(false);
    save(() => saveForfeitAction(matchId, side, savedSets !== null));
  }

  return <div className={styles.result}>
    <form ref={formRef} className={styles.resultForm} aria-label={`Forfeit for ${matchName}`} aria-busy={pending} noValidate onSubmit={submit}>
      <fieldset className={styles.forfeitTeams} disabled={pending || !open}>
        <legend>Which team forfeits?</legend>
        {([["home", homeTeamName], ["away", awayTeamName]] as const).map(([value, name]) => <label key={value}>
          <input type="radio" name={`forfeit-${matchId}`} value={value} checked={side === value} onChange={() => { setSide(value); setFailure(null); setConfirming(false); }} />
          <span>{name}</span>
        </label>)}
      </fieldset>
      <p className={styles.hint}>The other team wins 2–0 with 21–0, 21–0. This applies to this match only.</p>
      {!open && <InlineMessage tone="locked">The stage of this match is closed, so a forfeit can no longer be saved.</InlineMessage>}
      {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
      {!confirming && <div className={styles.formActions}>
        <Button type="button" variant="tertiary" disabled={pending} onClick={onEnterScores}>Enter scores instead</Button>
        <Button type="button" disabled={pending} onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={pending || !open}>{pending ? "Saving…" : "Save forfeit"}</Button>
      </div>}
    </form>
    {confirming && side && <div ref={confirmRef}><InlineConfirm
      title={`forfeit by ${loser}`}
      consequence={`Record a forfeit by ${loser}? ${winner} wins 2–0 (21–0, 21–0).${savedSets ? ` This replaces the saved result of ${matchName}, ${formatScore(savedSets)}.` : ""} Public results change immediately.`}
      onCancel={() => { setConfirming(false); formRef.current?.querySelector<HTMLInputElement>("input:checked")?.focus(); }}
      onConfirm={saveForfeit}
    /></div>}
  </div>;
}
