"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { saveGroupResultAction, saveKnockoutResultAction } from "@/app/organizer/actions";
import { Button, InlineConfirm, InlineMessage } from "@/app/organizer/setup-ui";
import { formatScore, getGroupSetError, type SetScore } from "@/src/tournament/group-scoring";
import { getKnockoutSetError, needsDecidingSet } from "@/src/tournament/knockout-scoring";
import { getRandomScore } from "@/src/tournament/test-scores";
import styles from "./matches.module.css";

type Draft = { home: string; away: string };
const sides = ["home", "away"] as const;
const toPoints = (value: string) => /^\d+$/.test(value.trim()) ? Number(value) : Number.NaN;
const toScore = (draft: Draft[]) => draft.map((set) => ({ homePoints: toPoints(set.home), awayPoints: toPoints(set.away) }));
const rules = {
  group: "Group match: two sets to 21, no two-point lead needed (21–20 is valid). One set each is a draw.",
  knockout: "Knockout match: two sets to 21 with a two-point lead, at most 23 points (23–22 is valid). At one set each, a deciding set to 11 without a two-point lead."
};

export function ResultForm({ matchId, homeTeamName, awayTeamName, savedSets, savedForfeit, knockout, open, onSaved, onCancel, onForfeit }: {
  matchId: string;
  homeTeamName: string;
  awayTeamName: string;
  savedSets: SetScore[] | null;
  /** The saved result is a forfeit, so its administrative score is not offered for editing. */
  savedForfeit: boolean;
  /** Knockout matches have their own set rules and a deciding set at one set each. */
  knockout: boolean;
  /** False once the stage is locked: the entered scores stay visible but cannot be saved. */
  open: boolean;
  onSaved: (notice?: string) => void;
  onCancel: () => void;
  onForfeit: () => void;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft[]>(() => (knockout ? [0, 1, 2] : [0, 1]).map((index) => {
    const saved = savedForfeit ? undefined : savedSets?.[index];
    return saved ? { home: String(saved.homePoints), away: String(saved.awayPoints) } : { home: "", away: "" };
  }));
  const [errors, setErrors] = useState<(string | null)[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const inFlightRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  // The deciding set exists only at one set each; hidden points are never sent.
  const visibleSets = knockout && !needsDecidingSet(toScore(draft)) ? draft.slice(0, 2) : draft;
  const matchName = `${homeTeamName} vs ${awayTeamName}`;

  useEffect(() => { formRef.current?.querySelector("input")?.focus(); }, []);
  useEffect(() => { if (confirming) confirmRef.current?.querySelector("button")?.focus(); }, [confirming]);

  function change(setIndex: number, side: keyof Draft, value: string) {
    setDraft((current) => current.map((set, index) => index === setIndex ? { ...set, [side]: value } : set));
    setErrors((current) => current.map((error, index) => index === setIndex ? null : error));
    setConfirming(false);
  }

  /** Development only. */
  function fillRandomScore() {
    const score = getRandomScore(knockout);
    setDraft((current) => current.map((_, index) => {
      const set = score[index];
      return set ? { home: String(set.homePoints), away: String(set.awayPoints) } : { home: "", away: "" };
    }));
    setErrors([]);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (inFlightRef.current || !open) return;
    const nextErrors = toScore(visibleSets).map((set, index) => knockout
      ? getKnockoutSetError(index + 1, set.homePoints, set.awayPoints)
      : getGroupSetError(set.homePoints, set.awayPoints));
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
        const result = await (knockout ? saveKnockoutResultAction : saveGroupResultAction)(matchId, toScore(visibleSets), savedSets !== null);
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
      <p id={hintId} className={styles.hint}>{knockout ? rules.knockout : rules.group}</p>
      <div className={styles.sets}>
        {/* Each input carries its own team and set label, so the visible headings are hidden from assistive technology. */}
        <div className={styles.setRow} aria-hidden="true"><span /><strong>{homeTeamName}</strong><strong>{awayTeamName}</strong></div>
        {visibleSets.map((set, index) => {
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
      {(process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_TEST_HELPERS === "true") && !confirming && <div><Button type="button" disabled={pending || !open} onClick={fillRandomScore}>Random test score</Button></div>}
      {!open && <InlineMessage tone="locked">The {knockout ? "stage of this match" : "group stage"} is closed, so this result can no longer be saved.</InlineMessage>}
      {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
      {!confirming && <div className={styles.formActions}>
        <Button type="button" variant="tertiary" disabled={pending || !open} onClick={onForfeit}>Record a forfeit</Button>
        <Button type="button" disabled={pending} onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={pending || !open}>{pending ? "Saving…" : "Save result"}</Button>
      </div>}
    </form>
    {confirming && savedSets && <div ref={confirmRef}><InlineConfirm
      title={`replace the result of ${matchName}`}
      consequence={`Replace the saved ${savedForfeit ? "forfeit" : "result"} of ${matchName}, ${formatScore(savedSets)}, with ${formatScore(toScore(visibleSets))}? ${knockout ? "The bracket" : "Standings"} and public results change immediately.`}
      onCancel={() => { setConfirming(false); formRef.current?.querySelector("input")?.focus(); }}
      onConfirm={save}
    /></div>}
  </div>;
}
