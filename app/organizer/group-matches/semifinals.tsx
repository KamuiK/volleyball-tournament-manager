"use client";

import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { saveLotOutcomeAction, startSemifinalsAction } from "@/app/organizer/actions";
import { Badge, Button, InlineConfirm, InlineMessage } from "@/app/organizer/setup-ui";
import type { loadGroupMatches } from "@/src/tournament/group-matches";
import { formatTiedTeams, type QualificationTie } from "@/src/tournament/qualification";
import styles from "./group-matches.module.css";

type GroupMatchesData = NonNullable<Awaited<ReturnType<typeof loadGroupMatches>>>;
type SaveResult = Awaited<ReturnType<typeof startSemifinalsAction>>;

/** Runs one save at a time and reports a failure, or null when a new attempt starts. */
function useSave(unconfirmedMessage: string, onSaved: () => void, setFailure: (message: string | null) => void) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const inFlightRef = useRef(false);
  function save(action: () => Promise<SaveResult>) {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setFailure(null);
    startTransition(async () => {
      try {
        const result = await action();
        startTransition(() => {
          if (result.ok) onSaved();
          else {
            setFailure(result.message);
            // A rejected change usually means this page is out of date. Successful actions revalidate it themselves.
            router.refresh();
          }
        });
      } catch {
        startTransition(() => setFailure(unconfirmedMessage));
      } finally {
        inFlightRef.current = false;
      }
    });
  }
  return { pending, save };
}

export function SemifinalsSection({ standings, semifinals, open }: Pick<GroupMatchesData, "standings" | "semifinals"> & {
  /** False once the group stage is locked. */
  open: boolean;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLDivElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // Kept here because a refresh after a rejected save can replace or remove the tie panel.
  const [lotFailures, setLotFailures] = useState<Record<string, string | null>>({});
  const { blockers, pairings } = semifinals;
  const focusHeading = () => headingRef.current?.focus();
  const { pending, save } = useSave("Could not confirm that the semifinals were started. Check the connection and reload before trying again.", focusHeading, setFailure);

  useEffect(() => { if (confirming) confirmRef.current?.querySelector("button")?.focus(); }, [confirming]);

  function start() {
    if (!pairings) return;
    setConfirming(false);
    save(() => startSemifinalsAction(pairings.flatMap(({ home, away }) => [home.teamId, away.teamId])));
  }

  return <section id="semifinals" className="plain-section" aria-labelledby="semifinals-heading">
    <div className="section-head"><div className="section-head__copy">
      <h2 id="semifinals-heading" ref={headingRef} tabIndex={-1}>Semifinals</h2>
      <p>The top two teams of each group qualify.</p>
    </div></div>
    <div className={styles.semifinals}>
      {!open && <InlineMessage tone="locked">The group stage is closed. Group results, standings, and lot outcomes are locked.</InlineMessage>}
      {standings.map(({ group, tie }) => <Fragment key={group}>{tie && <TieResolution
        key={`${group}-${tie.resolved}-${tie.firstRank}-${tie.teams.map((team) => team.teamId).join()}`}
        group={group} tie={tie} open={open} onSaved={focusHeading} setFailure={(message) => setLotFailures((current) => ({ ...current, [group]: message }))}
      />}
      {open && lotFailures[group] && <InlineMessage tone="danger">{lotFailures[group]}</InlineMessage>}</Fragment>)}
      {pairings && <ul className={styles.pairings} aria-label="Semifinal pairings">{pairings.map(({ name, home, away }) => <li key={name}>
        <span>{name}</span><strong>{home.teamName} <small>{home.slot}</small></strong><span>vs</span><strong>{away.teamName} <small>{away.slot}</small></strong>
      </li>)}</ul>}
      {open && <>
        {blockers.length > 0 && <div className={styles.blockers}>
          <p id="semifinal-blockers">Before the semifinals can start:</p>
          <ul aria-labelledby="semifinal-blockers">{blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul>
        </div>}
        {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
        {confirming && pairings
          ? <div ref={confirmRef}><InlineConfirm
            title="start semifinals"
            consequence={`Start the semifinals with ${pairings.map(({ home, away }) => `${home.teamName} vs ${away.teamName}`).join(" and ")}? All group results, standings, and lot outcomes are locked. The group stage cannot be reopened.`}
            onCancel={() => { setConfirming(false); requestAnimationFrame(() => startRef.current?.querySelector("button")?.focus()); }}
            onConfirm={start}
          /></div>
          : <div ref={startRef}><Button variant="primary" type="button" disabled={!pairings || pending} onClick={() => setConfirming(true)}>{pending ? "Starting…" : "Start semifinals"}</Button></div>}
      </>}
    </div>
  </section>;
}

function TieResolution({ group, tie, open, onSaved, setFailure }: { group: string; tie: QualificationTie; open: boolean; onSaved: () => void; setFailure: (message: string | null) => void }) {
  const { firstRank, teams, resolved } = tie;
  const lastRank = firstRank + teams.length - 1;
  const [order, setOrder] = useState<string[]>(() => teams.map((team) => resolved ? team.teamId : ""));
  const [editing, setEditing] = useState(!resolved);
  const [confirming, setConfirming] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const { pending, save } = useSave(`Could not confirm that the lot outcome for ${group} was saved. Check the connection and reload before trying again.`, () => {
    setEditing(false);
    onSaved();
  }, setFailure);
  const id = `lots-${group === "Group B" ? "b" : "a"}`;
  const teamName = (teamId: string) => teams.find((team) => team.teamId === teamId)?.teamName ?? "";

  useEffect(() => { if (confirming) confirmRef.current?.querySelector("button")?.focus(); }, [confirming]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (order.includes("") || new Set(order).size !== order.length) {
      setFailure("Choose a different team for every rank.");
      return;
    }
    setFailure(null);
    if (resolved) setConfirming(true);
    else submitOrder();
  }

  function submitOrder() {
    setConfirming(false);
    save(() => saveLotOutcomeAction(group, order, resolved));
  }

  function cancel() {
    setOrder(teams.map((team) => team.teamId));
    setFailure(null);
    setConfirming(false);
    setEditing(false);
    onSaved();
  }

  return <section className={styles.tie} aria-labelledby={`${id}-heading`}>
    <header><h3 id={`${id}-heading`}>{group}: tie for ranks {firstRank} to {lastRank}</h3><Badge tone={resolved ? "success" : "warning"}>{resolved ? "Lots recorded" : "Lots needed"}</Badge></header>
    <p>{formatTiedTeams(tie)} are equal on table points, point difference, and points scored. {teams.length === 2
      ? "Their direct match was a draw."
      : "Head-to-head applies only to two teams."} {lastRank === 2
      ? "The order decides their semifinal opponents."
      : firstRank === 1 ? "The order decides who qualifies and the semifinal opponents." : "The order decides who qualifies as second."}</p>
    {!editing ? <>
      <p id={`${id}-order`}>Order decided by drawing lots:</p>
      <ol start={firstRank} aria-labelledby={`${id}-order`}>{teams.map((team) => <li key={team.teamId}>{team.teamName}</li>)}</ol>
      {open && <div><Button type="button" aria-label={`Change lot outcome for ${group}`} onClick={() => setEditing(true)}>Change</Button></div>}
    </> : open && <form ref={formRef} aria-label={`Lot outcome for ${group}`} aria-busy={pending} noValidate onSubmit={submit}>
      <p>Draw lots, then enter the order. Scores do not change.</p>
      {order.map((teamId, index) => <div key={index} className={styles.lotRow}>
        <label htmlFor={`${id}-${index}`}>Rank {firstRank + index}</label>
        <select id={`${id}-${index}`} value={teamId} disabled={pending} onChange={(event) => {
          const next = event.target.value;
          setOrder((current) => current.map((item, position) => position === index ? next : item));
          setConfirming(false);
        }}>
          <option value="" disabled>Choose a team</option>
          {teams.map((team) => <option key={team.teamId} value={team.teamId}>{team.teamName}</option>)}
        </select>
      </div>)}
      {!confirming && <div className={styles.formActions}>
        {resolved && <Button type="button" disabled={pending} onClick={cancel}>Cancel</Button>}
        <Button type="submit" variant="primary" disabled={pending}>{pending ? "Saving…" : "Save lot outcome"}</Button>
      </div>}
    </form>}
    {editing && confirming && <div ref={confirmRef}><InlineConfirm
      title={`replace lot outcome for ${group}`}
      consequence={`Replace the recorded order for ${group}, ${teams.map((team) => team.teamName).join(", ")}, with ${order.map(teamName).join(", ")}? Standings change immediately.`}
      onCancel={() => { setConfirming(false); formRef.current?.querySelector("select")?.focus(); }}
      onConfirm={submitOrder}
    /></div>}
  </section>;
}
