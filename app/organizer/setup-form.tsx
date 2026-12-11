"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type SetStateAction, type Dispatch } from "react";
import {
  assignTeamAction,
  createCourtAction,
  createTeamAction,
  deleteCourtAction,
  deleteTeamAction,
  renameCourtAction,
  renameTeamAction,
  startGroupStageAction
} from "@/app/organizer/actions";
import { Badge, Button, FormField, IconButton, InlineConfirm, InlineMessage, ReadinessPanel, RowState, UiIcon } from "@/app/organizer/setup-ui";
import type { loadSetup } from "@/src/tournament/setup";
import { getStartReadinessBlockers } from "@/src/tournament/setup-validation";
import { signOutOrganizer } from "@/app/login/actions";

type Setup = NonNullable<Awaited<ReturnType<typeof loadSetup>>>;
type ActionResult = { ok: true; message?: string } | { ok: false; message: string; field?: string };
type Feedback = { state: "saving" | "success" | "error"; message: string; field?: string };
type NameFocusRequest = { key: string; entity: string; input: HTMLInputElement; form: HTMLFormElement; activeAtSubmit: Element | null };

function feedbackId(key: string) {
  return `feedback-${key.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

function FeedbackMessage({ feedback, id }: { feedback?: Feedback; id: string }) {
  if (!feedback || feedback.state === "saving" || feedback.state === "success") return null;
  return <InlineMessage id={id} tone="danger">{feedback.message}</InlineMessage>;
}

function feedbackState(feedback?: Feedback) {
  if (!feedback) return null;
  const state = feedback.state === "success" ? "saved" : feedback.state === "error" ? "failed" : "saving";
  const label = state === "saved" ? "Saved" : state === "failed" ? "Failed" : "Saving…";
  return <RowState state={state}>{label}</RowState>;
}

function teamCountLabel(count: number) {
  return `${count} ${count === 1 ? "team" : "teams"}`;
}

export function SetupForm({ setup }: { setup: Setup }) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({});
  const [pendingKeys, setPendingKeys] = useState<Set<string>>(new Set());
  const [busyEntities, setBusyEntities] = useState<Set<string>>(new Set());
  const [teamDrafts, setTeamDrafts] = useState<Record<string, string>>({});
  const [courtDrafts, setCourtDrafts] = useState<Record<string, string>>({});
  const [newTeamDraft, setNewTeamDraft] = useState("");
  const [newCourtDraft, setNewCourtDraft] = useState("");
  const [confirmedTeamNames, setConfirmedTeamNames] = useState<Record<string, string>>({});
  const [confirmedCourtNames, setConfirmedCourtNames] = useState<Record<string, string>>({});
  const [optimisticGroups, setOptimisticGroups] = useState<Record<string, string>>({});
  const [confirmedGroups, setConfirmedGroups] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmStart, setConfirmStart] = useState(false);
  const [startPending, setStartPending] = useState(false);
  const [startSubmitted, setStartSubmitted] = useState(false);

  const pendingKeysRef = useRef(new Set<string>());
  const busyEntitiesRef = useRef(new Set<string>());
  const startPendingRef = useRef(false);
  const startSubmittedRef = useRef(false);
  const nameFocusRequestRef = useRef<NameFocusRequest | null>(null);

  const setupLocked = setup.tournament.currentStage !== "setup" || startSubmitted;
  const writesBlocked = startPending || (startSubmitted && setup.tournament.currentStage === "setup");
  const groupA = setup.teams.filter((team) => team.groupLabel === "Group A").length;
  const groupB = setup.teams.filter((team) => team.groupLabel === "Group B").length;
  const assignedTeamCount = setup.teams.filter((team) => Boolean(team.groupLabel)).length;
  const blockers = getStartReadinessBlockers({
    stage: setup.tournament.currentStage,
    teamCount: setup.teams.length,
    assignedTeamCount,
    groupACount: groupA,
    groupBCount: groupB,
    courtCount: setup.courts.length
  });
  const hasPendingWrites = pendingKeys.size > 0;
  const started = setup.tournament.currentStage !== "setup";

  useEffect(() => {
    const teamNames = new Map(setup.teams.map((team) => [team.id, team.name]));
    setConfirmedTeamNames((current) => Object.fromEntries(Object.entries(current).filter(([id, name]) => teamNames.get(id) !== name)));
    const courtNames = new Map(setup.courts.map((court) => [court.id, court.name]));
    setConfirmedCourtNames((current) => Object.fromEntries(Object.entries(current).filter(([id, name]) => courtNames.get(id) !== name)));
    const groupLabels = new Map(setup.teams.map((team) => [team.id, team.groupLabel ?? ""]));
    setConfirmedGroups((current) => Object.fromEntries(Object.entries(current).filter(([id, label]) => groupLabels.get(id) !== label)));
  }, [setup.teams, setup.courts]);

  useEffect(() => {
    const request = nameFocusRequestRef.current;
    if (!request || busyEntities.has(request.entity) || feedback[request.key]?.state !== "error") return;
    nameFocusRequestRef.current = null;
    const activeElement = document.activeElement;
    if (activeElement === document.body || activeElement === request.activeAtSubmit || request.form.contains(activeElement)) request.input.focus();
  }, [busyEntities, feedback]);

  function runWrite(key: string, entity: string, action: () => Promise<ActionResult>, onSuccess?: (message?: string) => void, onFailure?: () => void, field?: string) {
    const isTeamWrite = entity === "create-team" || entity.startsWith("team-");
    const transitionStillPending = startSubmittedRef.current && (setup.tournament.currentStage === "setup" || isTeamWrite);
    if (startPendingRef.current || transitionStillPending || pendingKeysRef.current.has(key) || busyEntitiesRef.current.has(entity)) return false;
    pendingKeysRef.current.add(key);
    busyEntitiesRef.current.add(entity);
    setPendingKeys(new Set(pendingKeysRef.current));
    setBusyEntities(new Set(busyEntitiesRef.current));
    setFeedback((current) => ({ ...current, [key]: { state: "saving", message: "Saving…" } }));

    void (async () => {
      let result: ActionResult;
      try { result = await action(); }
      catch { result = { ok: false, message: "The change was not saved. Your entered values are still available; try again." }; }
      if (result.ok) {
        onSuccess?.(result.message);
        setFeedback((current) => ({ ...current, [key]: { state: "success", message: result.message ?? "Saved." } }));
        router.refresh();
      } else {
        onFailure?.();
        setFeedback((current) => ({ ...current, [key]: { state: "error", message: result.message, field: result.field ?? field } }));
      }
      pendingKeysRef.current.delete(key);
      busyEntitiesRef.current.delete(entity);
      setPendingKeys(new Set(pendingKeysRef.current));
      setBusyEntities(new Set(busyEntitiesRef.current));
    })();
    return true;
  }

  function runStart() {
    if (pendingKeysRef.current.size > 0 || startPendingRef.current || startSubmittedRef.current || blockers.length > 0) return;
    setConfirmStart(false);
    startPendingRef.current = true;
    setStartPending(true);
    setFeedback((current) => ({ ...current, start: { state: "saving", message: "Starting group stage…" } }));
    void (async () => {
      let result: ActionResult;
      try { result = await startGroupStageAction(true); }
      catch { result = { ok: false, message: "The group stage was not started. Try again." }; }
      if (result.ok) {
        startSubmittedRef.current = true;
        setStartSubmitted(true);
        setFeedback((current) => ({ ...current, start: { state: "success", message: result.message ?? "Group stage started." } }));
        router.refresh();
      } else setFeedback((current) => ({ ...current, start: { state: "error", message: result.message } }));
      startPendingRef.current = false;
      setStartPending(false);
    })();
  }

  function submitName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    return String(new FormData(event.currentTarget).get("name") ?? "");
  }

  function focusFailedName(key: string, entity: string, form: HTMLFormElement) {
    const input = form.querySelector<HTMLInputElement>('input[name="name"]');
    const activeAtSubmit = document.activeElement;
    return () => { if (input) nameFocusRequestRef.current = { key, entity, input, form, activeAtSubmit }; };
  }

  function updateDraft(setter: Dispatch<SetStateAction<Record<string, string>>>, id: string, value: string, saved: string) {
    setter((current) => {
      if (value === saved) { const next = { ...current }; delete next[id]; return next; }
      return { ...current, [id]: value };
    });
  }

  return <main className="setup-main">
    <div className="setup-shell">
      <div className="topbar">
        <div className="brand-mark" aria-hidden="true">VM</div>
        <div className="brand-copy"><strong>Volleyball Tournament Manager</strong><span>Organizer</span></div>
        <form action={signOutOrganizer} className="setup-signout"><IconButton label="Sign out" tooltip="Sign out" type="submit"><UiIcon name="logout" /></IconButton></form>
      </div>
      <header className="page-head">
        <div><p className="page-head__eyebrow">Tournament setup</p><h1>{setup.tournament.name}</h1><p>Manage teams, groups, and courts before play begins.</p></div>
        <Badge tone={started ? "success" : "warning"}>{started ? "Group stage" : "Preparation"}</Badge>
      </header>
      <div className="workspace">
        <div className="workspace__main">
          <section className="plain-section" aria-labelledby="teams-heading">
            <div className="section-head">
              <div className="section-head__copy"><h2 id="teams-heading">Teams</h2><p>Set each team’s name and group. Groups must contain 5–6 teams.</p></div>
              <div className="group-counts" aria-label="Teams per group">
                <div className="group-count group-count--a"><Badge tone="group-a">A</Badge><span>{teamCountLabel(groupA)}</span></div>
                <div className="group-count group-count--b"><Badge tone="group-b">B</Badge><span>{teamCountLabel(groupB)}</span></div>
              </div>
              {!setupLocked && <form className="add-team" onSubmit={(event) => {
                  const submittedName = submitName(event);
                  const focusFailure = focusFailedName("create-team", "create-team", event.currentTarget);
                  runWrite("create-team", "create-team", () => createTeamAction(submittedName), () => setNewTeamDraft((current) => current === submittedName ? "" : current), focusFailure, "name");
                }}>
                  <FormField id="new-team" label="New team name"><input id="new-team" name="name" placeholder="Team name" value={newTeamDraft} onChange={(event) => setNewTeamDraft(event.target.value)} maxLength={160} disabled={writesBlocked || busyEntities.has("create-team")} aria-invalid={feedback["create-team"]?.state === "error" && feedback["create-team"]?.field === "name"} aria-describedby={feedback["create-team"]?.state === "error" ? feedbackId("create-team") : undefined} /></FormField>
                  <Button variant="primary" disabled={writesBlocked || busyEntities.has("create-team")}><UiIcon name="plus" />{busyEntities.has("create-team") ? "Saving…" : "Add team"}</Button>
                </form>}
            </div>
            {feedback["create-team"]?.state === "error" && <FeedbackMessage feedback={feedback["create-team"]} id={feedbackId("create-team")} />}
            {setup.teams.length === 0 && <p className="empty-copy">No teams yet. Add the tournament teams above.</p>}
            {setup.teams.length > 0 && <>
              <div className="column-head column-head--teams" aria-hidden="true"><span>No.</span><span>Team name</span><span>Group</span><span>State</span><span /></div>
              <ul className="divided-list">{setup.teams.map((team, index) => {
                const nameKey = `team-name-${team.id}`;
                const groupKey = `team-group-${team.id}`;
                const deleteKey = `team-delete-${team.id}`;
                const entity = `team-${team.id}`;
                const savedName = confirmedTeamNames[team.id] ?? team.name;
                const groupValue = team.id in optimisticGroups ? optimisticGroups[team.id] : team.id in confirmedGroups ? confirmedGroups[team.id] : team.groupLabel ?? "";
                const busy = busyEntities.has(entity) || setupLocked;
                const nameFeedback = feedback[nameKey];
                const groupFeedback = feedback[groupKey];
                const deleteFeedback = feedback[deleteKey];
                const nameError = nameFeedback?.state === "error" && nameFeedback.field === "name";
                const deleteAssigned = Boolean(groupValue);
                return <li key={team.id} className="team-row">
                  <span className="team-row__number">{String(index + 1).padStart(2, "0")}</span>
                  <form className="team-row__name" onSubmit={(event) => {
                    const submittedName = submitName(event);
                    const focusFailure = focusFailedName(nameKey, entity, event.currentTarget);
                    runWrite(nameKey, entity, () => renameTeamAction(team.id, submittedName), () => {
                      setConfirmedTeamNames((current) => ({ ...current, [team.id]: submittedName.trim() }));
                      setTeamDrafts((current) => current[team.id] === submittedName ? Object.fromEntries(Object.entries(current).filter(([id]) => id !== team.id)) : current);
                    }, focusFailure, "name");
                  }}>
                    <label className="field-label row-field-label" htmlFor={`team-${team.id}`}>Team name</label>
                    <div className="name-control"><input id={`team-${team.id}`} name="name" value={teamDrafts[team.id] ?? savedName} onChange={(event) => updateDraft(setTeamDrafts, team.id, event.target.value, savedName)} maxLength={160} disabled={busy || writesBlocked} aria-invalid={Boolean(nameError)} aria-describedby={nameError ? feedbackId(nameKey) : undefined} /><Button variant="small" disabled={busy || writesBlocked}>Save</Button></div>
                  </form>
                  <div className="team-row__group field"><label className="row-field-label" htmlFor={`group-${team.id}`}>Group</label><div className={`select-wrap ${groupValue === "Group A" ? "select-wrap--group-a" : groupValue === "Group B" ? "select-wrap--group-b" : ""}`}>
                    <select id={`group-${team.id}`} value={groupValue} disabled={busy || writesBlocked} aria-label={`Group for ${team.name}`} aria-invalid={groupFeedback?.state === "error"} aria-describedby={groupFeedback?.state === "error" ? feedbackId(groupKey) : undefined} onChange={(event) => {
                      const requested = event.target.value;
                      const previous = groupValue;
                      const startedWrite = runWrite(groupKey, entity, () => assignTeamAction(team.id, requested), () => {
                        setOptimisticGroups((current) => { const next = { ...current }; delete next[team.id]; return next; });
                        setConfirmedGroups((current) => ({ ...current, [team.id]: requested }));
                      }, () => {
                        setOptimisticGroups((current) => { const next = { ...current }; delete next[team.id]; return next; });
                        setConfirmedGroups((current) => ({ ...current, [team.id]: previous }));
                      });
                      if (startedWrite) setOptimisticGroups((current) => ({ ...current, [team.id]: requested }));
                    }}><option value="">Unassigned</option><option value="Group A">A · Group A</option><option value="Group B">B · Group B</option></select><UiIcon name="chevron" size={16} />
                  </div></div>
                  <div className="team-row__state">{setupLocked ? <RowState state="locked">Locked</RowState> : <>{groupValue ? <Badge tone={groupValue === "Group A" ? "group-a" : "group-b"}>{groupValue === "Group A" ? "A" : "B"}</Badge> : <Badge>Unassigned</Badge>}{feedbackState(nameFeedback) ?? feedbackState(groupFeedback)}</>}{(nameFeedback?.state === "error" || groupFeedback?.state === "error") && <FeedbackMessage feedback={nameFeedback?.state === "error" ? nameFeedback : groupFeedback} id={feedbackId(nameFeedback?.state === "error" ? nameKey : groupKey)} />}</div>
                  <div className="team-row__delete"><IconButton label={`Delete ${team.name}`} tooltip={deleteAssigned ? "Unassign this team before deleting it" : `Delete ${team.name}`} disabled={busy || writesBlocked || deleteAssigned} onClick={() => setConfirmDelete(`team:${team.id}`)}><UiIcon name="trash" /></IconButton></div>
                  {confirmDelete === `team:${team.id}` && <InlineConfirm title={team.name} consequence={`Delete ${team.name} from this tournament? This removes the team record.`} onCancel={() => setConfirmDelete(null)} onConfirm={() => {
                    setConfirmDelete(null);
                    runWrite(deleteKey, entity, () => deleteTeamAction(team.id));
                  }} />}
                  {deleteFeedback?.state === "error" && <div className="row-feedback"><FeedbackMessage feedback={deleteFeedback} id={feedbackId(deleteKey)} /></div>}
                </li>;
              })}</ul>
            </>}
          </section>

          <section className="plain-section" aria-labelledby="courts-heading">
            <div className="section-head"><div className="section-head__copy"><h2 id="courts-heading">Courts</h2><p>Manage named courts. Courts with active matches stay locked.</p></div>
              <form className="add-team" onSubmit={(event) => {
                const submittedName = submitName(event);
                const focusFailure = focusFailedName("create-court", "create-court", event.currentTarget);
                runWrite("create-court", "create-court", () => createCourtAction(submittedName), () => setNewCourtDraft((current) => current === submittedName ? "" : current), focusFailure, "courtName");
              }}>
                <FormField id="new-court" label="New court name"><input id="new-court" name="name" placeholder="Court name" value={newCourtDraft} onChange={(event) => setNewCourtDraft(event.target.value)} maxLength={160} disabled={writesBlocked || busyEntities.has("create-court")} aria-invalid={feedback["create-court"]?.state === "error" && feedback["create-court"]?.field === "courtName"} aria-describedby={feedback["create-court"]?.state === "error" ? feedbackId("create-court") : undefined} /></FormField>
                <Button variant="primary" disabled={writesBlocked || busyEntities.has("create-court")}><UiIcon name="plus" />{busyEntities.has("create-court") ? "Saving…" : "Add court"}</Button>
              </form>
            </div>
            {feedback["create-court"]?.state === "error" && <FeedbackMessage feedback={feedback["create-court"]} id={feedbackId("create-court")} />}
            {setup.courts.length === 0 && <p className="empty-copy">No courts yet. Add at least one named court before starting.</p>}
            {setup.courts.length > 0 && <>
              <div className="column-head court-column-head" aria-hidden="true"><span /><span>Court name</span><span>State</span><span /></div>
              <ul className="divided-list">{setup.courts.map((court) => {
                const nameKey = `court-name-${court.id}`;
                const deleteKey = `court-delete-${court.id}`;
                const entity = `court-${court.id}`;
                const savedName = confirmedCourtNames[court.id] ?? court.name;
                const busy = busyEntities.has(entity);
                const nameFeedback = feedback[nameKey];
                const deleteFeedback = feedback[deleteKey];
                const active = court.hasActiveAssignment;
                const nameError = nameFeedback?.state === "error" && nameFeedback.field === "courtName";
                return <li key={court.id} className="court-row">
                  <span className="row-symbol"><UiIcon name="court" /></span>
                  <form className="court-row__name" onSubmit={(event) => {
                    const submittedName = submitName(event);
                    const focusFailure = focusFailedName(nameKey, entity, event.currentTarget);
                    runWrite(nameKey, entity, () => renameCourtAction(court.id, submittedName), () => {
                      setConfirmedCourtNames((current) => ({ ...current, [court.id]: submittedName.trim() }));
                      setCourtDrafts((current) => current[court.id] === submittedName ? Object.fromEntries(Object.entries(current).filter(([id]) => id !== court.id)) : current);
                    }, focusFailure, "courtName");
                  }}>
                    <label className="field-label row-field-label" htmlFor={`court-${court.id}`}>Court name</label>
                    <div className="name-control"><input id={`court-${court.id}`} name="name" value={courtDrafts[court.id] ?? savedName} onChange={(event) => updateDraft(setCourtDrafts, court.id, event.target.value, savedName)} maxLength={160} disabled={active || busy || writesBlocked} aria-invalid={Boolean(nameError)} aria-describedby={nameError ? feedbackId(nameKey) : undefined} /><Button variant="small" disabled={active || busy || writesBlocked}>Save</Button></div>
                  </form>
                  <div className="court-row__state">{active ? <><RowState state="locked">Locked</RowState><span className="sr-only">{court.name} is assigned to an active match.</span></> : feedbackState(nameFeedback)}{nameFeedback?.state === "error" && <FeedbackMessage feedback={nameFeedback} id={feedbackId(nameKey)} />}</div>
                  <div className="court-row__delete"><IconButton label={`Delete ${court.name}`} tooltip={active ? `${court.name} is assigned to an active match` : `Delete ${court.name}`} disabled={active || busy || writesBlocked} onClick={() => setConfirmDelete(`court:${court.id}`)}>{active ? <UiIcon name="lock" /> : <UiIcon name="trash" />}</IconButton></div>
                  {active && <div className="row-feedback"><InlineMessage tone="locked">{court.name} is assigned to an active match. Remove or complete that assignment before changing or deleting this court.</InlineMessage></div>}
                  {confirmDelete === `court:${court.id}` && <InlineConfirm title={court.name} consequence={`Delete ${court.name} from tournament setup?`} onCancel={() => setConfirmDelete(null)} onConfirm={() => {
                    setConfirmDelete(null);
                    runWrite(deleteKey, entity, () => deleteCourtAction(court.id));
                  }} />}
                  {deleteFeedback?.state === "error" && <div className="row-feedback"><FeedbackMessage feedback={deleteFeedback} id={feedbackId(deleteKey)} /></div>}
                </li>;
              })}</ul>
            </>}
          </section>
        </div>

        <ReadinessPanel
          title={started ? "Group stage started" : blockers.length ? "Setup in progress" : "Ready to start"}
          description={started ? "Team names and group assignments are locked." : blockers.length ? "Complete these items to start the group stage." : "All setup requirements are met."}
          items={[
            { label: `${setup.teams.length} of 10–12 teams`, ok: setup.teams.length >= 10 && setup.teams.length <= 12 },
            { label: `${assignedTeamCount} teams assigned to a group`, ok: assignedTeamCount === setup.teams.length && setup.teams.length > 0 },
            { label: `Group A ${groupA} · Group B ${groupB} (5–6 each)`, ok: [5, 6].includes(groupA) && [5, 6].includes(groupB) },
            { label: `${setup.courts.length} named court${setup.courts.length === 1 ? "" : "s"}`, ok: setup.courts.length > 0 }
          ]}
          blockers={blockers.map(({ message }) => message)}
          started={started}
          pendingWrites={hasPendingWrites}
          startPending={startPending}
          startSubmitted={startSubmitted}
          confirmStart={confirmStart}
          startError={feedback.start?.state === "error" ? feedback.start.message : undefined}
          startSuccess={feedback.start?.state === "success" ? feedback.start.message : undefined}
          onStart={() => setConfirmStart(true)}
          onCancelStart={() => setConfirmStart(false)}
          onConfirmStart={runStart}
        />
      </div>
    </div>
  </main>;
}
