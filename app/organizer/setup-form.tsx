"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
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
import { Badge, Button, FormField, IconButton, InlineConfirm, InlineMessage, LinkButton, ReadinessPanel, RowState, UiIcon } from "@/app/organizer/setup-ui";
import { TestHelpers } from "@/app/organizer/test-helpers";
import { stageLabels } from "@/src/tournament/stage-labels";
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
  const failedNameDraftsRef = useRef<Record<string, string>>({});
  const teamDraftsRef = useRef<Record<string, string>>({});
  const courtDraftsRef = useRef<Record<string, string>>({});
  const startPendingRef = useRef(false);
  const startSubmittedRef = useRef(false);
  const nameFocusRequestRef = useRef<NameFocusRequest | null>(null);

  const setupLocked = setup.tournament.currentStage !== "setup" || startSubmitted;
  const writesBlocked = startPending || (startSubmitted && setup.tournament.currentStage === "setup");
  const displayedGroupValues = Object.fromEntries(setup.teams.map((team) => [
    team.id,
    team.id in optimisticGroups ? optimisticGroups[team.id] : team.id in confirmedGroups ? confirmedGroups[team.id] : team.groupLabel ?? ""
  ]));
  const groupA = setup.teams.filter((team) => displayedGroupValues[team.id] === "Group A").length;
  const groupB = setup.teams.filter((team) => displayedGroupValues[team.id] === "Group B").length;
  const assignedTeamCount = setup.teams.filter((team) => Boolean(displayedGroupValues[team.id])).length;
  const unassignedTeamCount = setup.teams.length - assignedTeamCount;
  const unassignedTeamNames = setup.teams.filter((team) => !displayedGroupValues[team.id]).map((team) => team.name);
  const hasDirtyNameDrafts = setup.teams.some((team) => {
    const draft = teamDrafts[team.id];
    const saved = confirmedTeamNames[team.id] ?? team.name;
    return draft !== undefined && draft.trim() !== saved;
  }) || setup.courts.some((court) => {
    const draft = courtDrafts[court.id];
    const saved = confirmedCourtNames[court.id] ?? court.name;
    return draft !== undefined && draft.trim() !== saved;
  });
  const blockers = getStartReadinessBlockers({
    stage: setup.tournament.currentStage,
    teamCount: setup.teams.length,
    assignedTeamCount,
    groupACount: groupA,
    groupBCount: groupB,
    courtCount: setup.courts.length
  }, { unassignedTeamNames });
  const hasPendingWrites = pendingKeys.size > 0;
  const allChangesSaved = !hasPendingWrites && !hasDirtyNameDrafts;
  const readinessBlocked = blockers.length > 0 || !allChangesSaved;
  const started = setup.tournament.currentStage !== "setup";

  // Saved values are kept only until the refreshed setup contains them.
  const [seenSetup, setSeenSetup] = useState(setup);
  if (setup !== seenSetup) {
    setSeenSetup(setup);
    const teamNames = new Map(setup.teams.map((team) => [team.id, team.name]));
    setConfirmedTeamNames((current) => Object.fromEntries(Object.entries(current).filter(([id, name]) => teamNames.get(id) !== name)));
    const courtNames = new Map(setup.courts.map((court) => [court.id, court.name]));
    setConfirmedCourtNames((current) => Object.fromEntries(Object.entries(current).filter(([id, name]) => courtNames.get(id) !== name)));
    const groupLabels = new Map(setup.teams.map((team) => [team.id, team.groupLabel ?? ""]));
    setConfirmedGroups((current) => Object.fromEntries(Object.entries(current).filter(([id, label]) => groupLabels.get(id) !== label)));
  }

  useEffect(() => {
    const request = nameFocusRequestRef.current;
    if (!request || busyEntities.has(request.entity) || feedback[request.key]?.state !== "error") return;
    nameFocusRequestRef.current = null;
    const activeElement = document.activeElement;
    if (activeElement === document.body || activeElement === request.activeAtSubmit || request.form.contains(activeElement)) request.input.focus();
  }, [busyEntities, feedback]);

  function runWrite(key: string, entity: string, action: () => Promise<ActionResult>, onSuccess?: (message?: string) => boolean | void, onFailure?: () => boolean | void, field?: string) {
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
        const showSuccess = onSuccess?.(result.message) !== false;
        setFeedback((current) => {
          const next = { ...current };
          if (current[key]?.state === "saving") {
            if (showSuccess) next[key] = { state: "success", message: result.message ?? "Saved." };
            else delete next[key];
          }
          return next;
        });
        router.refresh();
      } else {
        const showError = onFailure?.() !== false;
        setFeedback((current) => {
          const next = { ...current };
          if (showError) next[key] = { state: "error", message: result.message, field: result.field ?? field };
          else delete next[key];
          return next;
        });
      }
      pendingKeysRef.current.delete(key);
      busyEntitiesRef.current.delete(entity);
      setPendingKeys(new Set(pendingKeysRef.current));
      setBusyEntities(new Set(busyEntitiesRef.current));
    })();
    return true;
  }

  function runStart() {
    if (pendingKeysRef.current.size > 0 || startPendingRef.current || startSubmittedRef.current || blockers.length > 0 || hasDirtyNameDrafts) return;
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

  function clearFeedback(key: string) {
    setFeedback((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function changeExistingName(kind: "team" | "court", id: string, value: string, saved: string) {
    const key = `${kind}-name-${id}`;
    const entity = `${kind}-${id}`;
    const draftsRef = kind === "team" ? teamDraftsRef : courtDraftsRef;
    const setDrafts = kind === "team" ? setTeamDrafts : setCourtDrafts;
    const saving = busyEntitiesRef.current.has(entity);
    setDrafts((current) => {
      if (value === saved && !saving) {
        const next = { ...current };
        delete next[id];
        return next;
      }
      return { ...current, [id]: value };
    });
    if (value === saved && !saving) delete draftsRef.current[id];
    else draftsRef.current[id] = value;
    if (failedNameDraftsRef.current[key] !== value) delete failedNameDraftsRef.current[key];
    if (feedback[key]?.state !== "saving") clearFeedback(key);
  }

  function revertExistingName(kind: "team" | "court", id: string) {
    const key = `${kind}-name-${id}`;
    const draftsRef = kind === "team" ? teamDraftsRef : courtDraftsRef;
    const setDrafts = kind === "team" ? setTeamDrafts : setCourtDrafts;
    const savedName = kind === "team"
      ? confirmedTeamNames[id] ?? setup.teams.find((team) => team.id === id)?.name ?? ""
      : confirmedCourtNames[id] ?? setup.courts.find((court) => court.id === id)?.name ?? "";
    if (busyEntitiesRef.current.has(`${kind}-${id}`)) {
      draftsRef.current[id] = savedName;
      setDrafts((current) => ({ ...current, [id]: savedName }));
    } else {
      delete draftsRef.current[id];
      setDrafts((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    }
    delete failedNameDraftsRef.current[key];
    clearFeedback(key);
  }

  function commitExistingName(kind: "team" | "court", id: string, value: string, trigger: "blur" | "enter", input?: HTMLInputElement) {
    if ((kind === "team" && setupLocked) || writesBlocked) return false;
    const key = `${kind}-name-${id}`;
    const entity = `${kind}-${id}`;
    const savedName = kind === "team"
      ? confirmedTeamNames[id] ?? setup.teams.find((team) => team.id === id)?.name ?? ""
      : confirmedCourtNames[id] ?? setup.courts.find((court) => court.id === id)?.name ?? "";
    if (value.trim() === savedName) {
      revertExistingName(kind, id);
      return false;
    }
    if (trigger === "blur" && failedNameDraftsRef.current[key] === value) return false;

    const draftsRef = kind === "team" ? teamDraftsRef : courtDraftsRef;
    const submittedName = value;
    const activeAtSubmit = document.activeElement;
    return runWrite(key, entity, () => kind === "team"
      ? renameTeamAction(id, submittedName)
      : renameCourtAction(id, submittedName), () => {
        const latestDraft = draftsRef.current[id] ?? savedName;
        const latestMatchesSaved = latestDraft.trim() === submittedName.trim();
        if (kind === "team") setConfirmedTeamNames((current) => ({ ...current, [id]: submittedName.trim() }));
        else setConfirmedCourtNames((current) => ({ ...current, [id]: submittedName.trim() }));
        if (latestMatchesSaved) {
          delete draftsRef.current[id];
          (kind === "team" ? setTeamDrafts : setCourtDrafts)((current) => {
            const next = { ...current };
            delete next[id];
            return next;
          });
          delete failedNameDraftsRef.current[key];
        }
        return latestMatchesSaved;
      }, () => {
        failedNameDraftsRef.current[key] = submittedName;
        const keepError = (draftsRef.current[id] ?? savedName).trim() === submittedName.trim();
        if (keepError && input?.form) {
          nameFocusRequestRef.current = { key, entity, input, form: input.form, activeAtSubmit };
        }
        return keepError;
      }, kind === "team" ? "name" : "courtName");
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
        <Badge tone={started ? "success" : "warning"}>{stageLabels[setup.tournament.currentStage]}</Badge>
      </header>
      <div className="workspace">
        <div className="workspace__main">
          {TestHelpers && !setupLocked && <TestHelpers kind="setup" />}
          <section className="plain-section" aria-labelledby="teams-heading">
            <div className="section-head">
              <div className="section-head__copy"><h2 id="teams-heading">Teams</h2><p>Set each team’s name and group. Groups must contain 5–6 teams.</p></div>
              <div className="group-counts" aria-label="Teams per group">
                <div className="group-count group-count--a"><Badge tone="group-a">A</Badge><span>{teamCountLabel(groupA)}</span></div>
                <div className="group-count group-count--b"><Badge tone="group-b">B</Badge><span>{teamCountLabel(groupB)}</span></div>
              </div>
            </div>
            {setup.teams.length === 0 && <p className="empty-copy">No teams yet. Use Add team to create the first team.</p>}
            {setup.teams.length > 0 && <>
              <div className="column-head column-head--teams" aria-hidden="true"><span>No.</span><span>Team name</span><span>Group</span><span>State</span><span /></div>
              <ul className="divided-list">{setup.teams.map((team, index) => {
                const nameKey = `team-name-${team.id}`;
                const groupKey = `team-group-${team.id}`;
                const deleteKey = `team-delete-${team.id}`;
                const entity = `team-${team.id}`;
                const savedName = confirmedTeamNames[team.id] ?? team.name;
                const groupValue = displayedGroupValues[team.id] ?? "";
                const busy = busyEntities.has(entity) || setupLocked;
                const nameFeedback = feedback[nameKey];
                const groupFeedback = feedback[groupKey];
                const deleteFeedback = feedback[deleteKey];
                const nameError = nameFeedback?.state === "error" && nameFeedback.field === "name";
                const groupError = groupFeedback?.state === "error";
                const deleteAssigned = Boolean(groupValue);
                const displayedName = teamDrafts[team.id] ?? savedName;
                return <li key={team.id} className="team-row">
                  <span className="team-row__number">{String(index + 1).padStart(2, "0")}</span>
                  <form className="team-row__name" onSubmit={(event) => { event.preventDefault(); const input = event.currentTarget.elements.namedItem("name") as HTMLInputElement; commitExistingName("team", team.id, input.value, "enter", input); }}>
                    <label className="field-label row-field-label" htmlFor={`team-${team.id}`}>Team name</label>
                    <div className="name-control"><input id={`team-${team.id}`} name="name" value={displayedName} onChange={(event) => changeExistingName("team", team.id, event.target.value, savedName)} onBlur={(event) => commitExistingName("team", team.id, event.currentTarget.value, "blur", event.currentTarget)} onKeyDown={(event) => {
                      if (event.key === "Enter") { event.preventDefault(); commitExistingName("team", team.id, event.currentTarget.value, "enter", event.currentTarget); }
                      if (event.key === "Escape") { event.preventDefault(); revertExistingName("team", team.id); }
                    }} maxLength={160} disabled={writesBlocked || setupLocked} aria-invalid={Boolean(nameError)} aria-describedby={nameError ? feedbackId(nameKey) : undefined} aria-busy={busyEntities.has(entity)} /></div>
                    <FeedbackMessage feedback={nameError ? nameFeedback : undefined} id={feedbackId(nameKey)} />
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
                  </div>{groupError && <FeedbackMessage feedback={groupFeedback} id={feedbackId(groupKey)} />}</div>
                  <div className="team-row__state">{setupLocked ? <RowState state="locked">Locked</RowState> : feedbackState(nameFeedback) ?? feedbackState(groupFeedback)}</div>
                  <div className="team-row__delete"><IconButton label={`Delete ${team.name}`} tooltip={deleteAssigned ? "Unassign this team before deleting it" : `Delete ${team.name}`} disabled={busy || writesBlocked || deleteAssigned} onClick={() => setConfirmDelete(`team:${team.id}`)}><UiIcon name="trash" /></IconButton></div>
                  {confirmDelete === `team:${team.id}` && <InlineConfirm title={team.name} consequence={`Delete ${team.name} from this tournament? This removes the team record.`} onCancel={() => setConfirmDelete(null)} onConfirm={() => {
                    setConfirmDelete(null);
                    runWrite(deleteKey, entity, () => deleteTeamAction(team.id));
                  }} />}
                  {deleteFeedback?.state === "error" && <div className="row-feedback"><FeedbackMessage feedback={deleteFeedback} id={feedbackId(deleteKey)} /></div>}
                </li>;
              })}</ul>
            </>}
            {!setupLocked && <form className="inline-add" onSubmit={(event) => {
              const submittedName = submitName(event);
              const focusFailure = focusFailedName("create-team", "create-team", event.currentTarget);
              runWrite("create-team", "create-team", () => createTeamAction(submittedName), () => setNewTeamDraft((current) => current === submittedName ? "" : current), focusFailure, "name");
            }}>
              <FormField id="new-team" label="New team name"><input id="new-team" name="name" placeholder="Team name" value={newTeamDraft} onChange={(event) => { setNewTeamDraft(event.target.value); if (feedback["create-team"]?.state !== "saving") clearFeedback("create-team"); }} maxLength={160} disabled={writesBlocked || busyEntities.has("create-team")} aria-invalid={feedback["create-team"]?.state === "error" && feedback["create-team"]?.field === "name"} aria-describedby={feedback["create-team"]?.state === "error" ? feedbackId("create-team") : undefined} /><FeedbackMessage feedback={feedback["create-team"]?.field === "name" ? feedback["create-team"] : undefined} id={feedbackId("create-team")} /></FormField>
              <Button variant="primary" disabled={writesBlocked || busyEntities.has("create-team")}><UiIcon name="plus" />{busyEntities.has("create-team") ? "Saving…" : "Add team"}</Button>
            </form>}
          </section>

          <section className="plain-section" aria-labelledby="courts-heading">
            <div className="section-head"><div className="section-head__copy"><h2 id="courts-heading">Courts</h2><p>Manage named courts. Courts with active matches stay locked.</p></div></div>
            {setup.courts.length === 0 && <p className="empty-copy">No courts yet. Use Add court to create the first court.</p>}
            {setup.courts.length > 0 && <>
              <div className="column-head court-column-head" aria-hidden="true"><span /><span>Court name</span><span /></div>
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
                  <form className="court-row__name" onSubmit={(event) => { event.preventDefault(); const input = event.currentTarget.elements.namedItem("name") as HTMLInputElement; commitExistingName("court", court.id, input.value, "enter", input); }}>
                    <label className="field-label row-field-label" htmlFor={`court-${court.id}`}>Court name</label>
                    <div className="court-row__editline"><div className="name-control"><input id={`court-${court.id}`} name="name" value={courtDrafts[court.id] ?? savedName} onChange={(event) => changeExistingName("court", court.id, event.target.value, savedName)} onBlur={(event) => commitExistingName("court", court.id, event.currentTarget.value, "blur", event.currentTarget)} onKeyDown={(event) => {
                      if (event.key === "Enter") { event.preventDefault(); commitExistingName("court", court.id, event.currentTarget.value, "enter", event.currentTarget); }
                      if (event.key === "Escape") { event.preventDefault(); revertExistingName("court", court.id); }
                    }} maxLength={160} disabled={active || writesBlocked} aria-invalid={Boolean(nameError)} aria-describedby={nameError ? feedbackId(nameKey) : undefined} aria-busy={busy} /></div>
                    <div className="court-row__state">{active ? <><RowState state="locked">Locked</RowState><span className="sr-only">{court.name} is assigned to an active match.</span></> : feedbackState(nameFeedback)}</div></div>
                    <FeedbackMessage feedback={nameError ? nameFeedback : undefined} id={feedbackId(nameKey)} />
                  </form>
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
            <form className="inline-add" onSubmit={(event) => {
              const submittedName = submitName(event);
              const focusFailure = focusFailedName("create-court", "create-court", event.currentTarget);
              runWrite("create-court", "create-court", () => createCourtAction(submittedName), () => setNewCourtDraft((current) => current === submittedName ? "" : current), focusFailure, "courtName");
            }}>
              <FormField id="new-court" label="New court name"><input id="new-court" name="name" placeholder="Court name" value={newCourtDraft} onChange={(event) => { setNewCourtDraft(event.target.value); if (feedback["create-court"]?.state !== "saving") clearFeedback("create-court"); }} maxLength={160} disabled={writesBlocked || busyEntities.has("create-court")} aria-invalid={feedback["create-court"]?.state === "error" && feedback["create-court"]?.field === "courtName"} aria-describedby={feedback["create-court"]?.state === "error" ? feedbackId("create-court") : undefined} /><FeedbackMessage feedback={feedback["create-court"]?.field === "courtName" ? feedback["create-court"] : undefined} id={feedbackId("create-court")} /></FormField>
              <Button variant="primary" disabled={writesBlocked || busyEntities.has("create-court")}><UiIcon name="plus" />{busyEntities.has("create-court") ? "Saving…" : "Add court"}</Button>
            </form>
          </section>

          <section className="plain-section" aria-labelledby="reset-heading">
            <div className="section-head"><div className="section-head__copy"><h2 id="reset-heading">Reset</h2><p>Clear results, groups, teams, or everything. You choose and confirm on the next page.</p></div></div>
            <LinkButton href="/organizer/reset">Reset options</LinkButton>
          </section>
        </div>

        <ReadinessPanel
          title={started ? "Group stage started" : readinessBlocked ? "Setup in progress" : "Ready to start"}
          description={started ? "Team names and group assignments are locked." : blockers.length ? "Complete these items to start the group stage." : hasDirtyNameDrafts ? "Save or discard name edits before starting." : hasPendingWrites ? "Wait for setup changes to finish saving." : "All setup requirements are met."}
          items={[
            { label: `${setup.teams.length} of 10–12 teams`, ok: setup.teams.length >= 10 && setup.teams.length <= 12 },
            { label: setup.teams.length === 0
              ? "No teams to assign yet"
              : unassignedTeamCount > 0
                ? `${unassignedTeamCount} ${unassignedTeamCount === 1 ? "team" : "teams"} unassigned`
                : `All ${setup.teams.length} teams assigned`, ok: setup.teams.length > 0 && unassignedTeamCount === 0 },
            { label: `Group A ${groupA} · Group B ${groupB} (5–6 each)`, ok: [5, 6].includes(groupA) && [5, 6].includes(groupB) },
            { label: `${setup.courts.length} named court${setup.courts.length === 1 ? "" : "s"}`, ok: setup.courts.length > 0 },
            { label: "All changes saved", ok: allChangesSaved }
          ]}
          blockers={blockers.map(({ message }) => message)}
          started={started}
          pendingWrites={hasPendingWrites}
          dirtyNameDrafts={hasDirtyNameDrafts}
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
