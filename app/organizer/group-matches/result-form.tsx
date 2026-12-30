"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { saveGroupResultAction } from "@/app/organizer/actions";
import { Button, InlineConfirm, InlineMessage } from "@/app/organizer/setup-ui";
import { formatScore, getGroupSetError, type GroupScore, type GroupScoreErrors, type SetScore } from "@/src/tournament/group-scoring";
import styles from "./group-matches.module.css";

type Draft = { home: string; away: string };
const sides = ["home", "away"] as const;
const toPoints = (value: string) => /^\d+$/.test(value.trim()) ? Number(value) : Number.NaN;
const toScore = (draft: Draft[]) => draft.map((set) => ({ homePoints: toPoints(set.home), awayPoints: toPoints(set.away) })) as GroupScore;

export function ResultForm({ matchId, homeTeamName, awayTeamName, savedSets, open, onSaved, onCancel }: {
  matchId: string;
  homeTeamName: string;
  awayTeamName: string;
  savedSets: SetScore[] | null;
  /** False once the group stage is locked: the entered scores stay visible but cannot be saved. */
  open: boolean;
  onSaved: (notice?: string) => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft[]>(() => [0, 1].map((index) => {
    const saved = savedSets?.[index];
    return saved ? { home: String(saved.homePoints), away: String(saved.awayPoints) } : { home: "", away: "" };
  }));
  const [errors, setErrors] = useState<GroupScoreErrors>([null, null]);
  const [failure, setFailure] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const inFlightRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const matchName = `${homeTeamName} vs ${awayTeamName}`;

  useEffect(() => { formRef.current?.querySelector("input")?.focus(); }, []);
  useEffect(() => { if (confirming) confirmRef.current?.querySelector("button")?.focus(); }, [confirming]);

  function change(setIndex: number, side: keyof Draft, value: string) {
    setDraft((current) => current.map((set, index) => index === setIndex ? { ...set, [side]: value } : set));
    setErrors((current) => current.map((error, index) => index === setIndex ? null : error) as GroupScoreErrors);
    setConfirming(false);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (inFlightRef.current || !open) return;
    const nextErrors = toScore(draft).map((set) => getGroupSetError(set.homePoints, set.awayPoints)) as GroupScoreErrors;
    setErrors(nextErrors);
    setFailure(null);
    const invalidSet = nextErrors.findIndex((error) => error !== null);
    if (invalidSet !== -1) {
      formRef.current?.querySelectorAll("input")[invalidSet * 2]?.focus();
      return;
    }
    if (savedSets) setConfirming(true);
    else save();
  }

  function save() {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setConfirming(false);
    setFailure(null);
    startTransition(async () => {
      try {
        const result = await saveGroupResultAction(matchId, toScore(draft), savedSets !== null);
        startTransition(() => {
          if (result.ok) onSaved(result.notice);
          else {
            setFailure(`The result was not saved. ${result.message}`);
            // A rejected result usually means this page is out of date. Successful actions revalidate it themselves.
            router.refresh();
          }
        });
      } catch {
        startTransition(() => setFailure(`Could not confirm that the result of ${matchName} was saved. Check the connection and try again.`));
      } finally {
        inFlightRef.current = false;
      }
    });
  }

  const hintId = `result-hint-${matchId}`;
  return <div className={styles.result}>
    <form ref={formRef} className={styles.resultForm} aria-label={`Result for ${matchName}`} aria-busy={pending} noValidate onSubmit={submit}>
      <p id={hintId} className={styles.hint}>Group match: two sets to 21, no two-point lead needed (21–20 is valid). One set each is a draw.</p>
      <div className={styles.sets}>
        {/* Each input carries its own team and set label, so the visible headings are hidden from assistive technology. */}
        <div className={styles.setRow} aria-hidden="true"><span /><strong>{homeTeamName}</strong><strong>{awayTeamName}</strong></div>
        {draft.map((set, index) => {
          const errorId = `result-error-${matchId}-${index + 1}`;
          return <div key={index} className={styles.setRow}>
            <span className={styles.setLabel} aria-hidden="true">Set {index + 1}</span>
            {sides.map((side) => <input
              key={side}
              aria-label={`${side === "home" ? homeTeamName : awayTeamName}, set ${index + 1} points`}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={2}
              value={set[side]}
              readOnly={pending || !open}
              aria-invalid={errors[index] ? true : undefined}
              aria-describedby={errors[index] ? `${errorId} ${hintId}` : hintId}
              onChange={(event) => change(index, side, event.target.value)}
            />)}
            {errors[index] && <div className={styles.setError}><InlineMessage id={errorId} tone="danger">{errors[index]}</InlineMessage></div>}
          </div>;
        })}
      </div>
      {!open && <InlineMessage tone="locked">The group stage is closed, so this result can no longer be saved.</InlineMessage>}
      {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
      {!confirming && <div className={styles.formActions}>
        <Button type="button" disabled={pending} onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={pending || !open}>{pending ? "Saving…" : "Save result"}</Button>
      </div>}
    </form>
    {confirming && savedSets && <div ref={confirmRef}><InlineConfirm
      title={`replace the result of ${matchName}`}
      consequence={`Replace the saved result of ${matchName}, ${formatScore(savedSets)}, with ${formatScore(toScore(draft))}? Standings and public results change immediately.`}
      onCancel={() => { setConfirming(false); formRef.current?.querySelector("input")?.focus(); }}
      onConfirm={save}
    /></div>}
  </div>;
}
