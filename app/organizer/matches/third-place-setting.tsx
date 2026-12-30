"use client";

import { useEffect, useRef, useState } from "react";
import { setThirdPlaceAction } from "@/app/organizer/actions";
import { Button, InlineConfirm, InlineMessage } from "@/app/organizer/setup-ui";
import { useSave } from "@/app/organizer/use-save";
import type { loadKnockout } from "@/src/tournament/knockout";
import { formatScore } from "@/src/tournament/group-scoring";
import styles from "./matches.module.css";

type ThirdPlaceMatch = NonNullable<Awaited<ReturnType<typeof loadKnockout>>>["thirdPlace"];

/** Turns the third-place match on or off. Losing a saved result or a court assignment needs a confirmation. */
export function ThirdPlaceSetting({ enabled, match }: { enabled: boolean; match: ThirdPlaceMatch }) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const restoreFocusRef = useRef(false);
  const { pending, save } = useSave("Could not confirm that the third-place setting was saved. Check the connection and reload before trying again.", () => { restoreFocusRef.current = true; }, setFailure);

  const matchName = match && `${match.homeTeamName} vs ${match.awayTeamName}`;
  const loss = match?.sets
    ? `The saved ${match.resultType === "forfeit" ? "forfeit" : "result"} of ${matchName}, ${formatScore(match.sets)}, is discarded.`
    : match?.assignment?.active ? `Match ${matchName} is removed from court “${match.assignment.courtName}”.` : null;

  useEffect(() => { if (confirming) confirmRef.current?.querySelector("button")?.focus(); }, [confirming]);
  // The button is replaced while confirming and disabled while saving, so focus returns once it can take it.
  useEffect(() => {
    if (pending || confirming || !restoreFocusRef.current) return;
    restoreFocusRef.current = false;
    buttonRef.current?.querySelector("button")?.focus();
  }, [pending, confirming]);

  function change() {
    const discardResult = confirming && Boolean(match?.sets);
    setConfirming(false);
    save(() => setThirdPlaceAction(!enabled, discardResult));
  }

  return <div className={styles.semifinals}>
    {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
    {confirming && enabled && loss
      ? <div ref={confirmRef}><InlineConfirm
        title="turn off third-place match"
        consequence={`Turn off the third-place match? ${loss} Semifinal point difference then decides third place.`}
        onCancel={() => { restoreFocusRef.current = true; setConfirming(false); }}
        onConfirm={change}
      /></div>
      : <div ref={buttonRef}><Button type="button" disabled={pending} onClick={() => enabled && loss ? setConfirming(true) : change()}>{pending ? "Saving…" : `Turn ${enabled ? "off" : "on"} third-place match`}</Button></div>}
  </div>;
}
