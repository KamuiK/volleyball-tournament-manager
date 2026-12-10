import "./tournament-setup.css";

type IconName =
  | "check"
  | "chevron"
  | "court"
  | "info"
  | "lock"
  | "more"
  | "plus"
  | "spinner"
  | "team"
  | "trash"
  | "warning"
  | "x";

function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    check: <path d="m5 12 4 4L19 6" />,
    chevron: <path d="m9 18 6-6-6-6" />,
    court: (
      <>
        <rect x="3" y="4" width="18" height="16" rx="1" />
        <path d="M12 4v16M3 12h18" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </>
    ),
    lock: (
      <>
        <rect x="5" y="10" width="14" height="10" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </>
    ),
    more: (
      <>
        <circle cx="5" cy="12" r="1" />
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    spinner: <path d="M20 12a8 8 0 1 1-2.34-5.66" />,
    team: (
      <>
        <circle cx="9" cy="8" r="3" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M3.5 19a5.5 5.5 0 0 1 11 0M14 15a4.5 4.5 0 0 1 6.5 4" />
      </>
    ),
    trash: (
      <>
        <path d="M4 7h16M9 3h6l1 4H8l1-4ZM6 7l1 14h10l1-14" />
        <path d="M10 11v6M14 11v6" />
      </>
    ),
    warning: (
      <>
        <path d="M12 3 2.8 20h18.4L12 3Z" />
        <path d="M12 9v5M12 17h.01" />
      </>
    ),
    x: <path d="m7 7 10 10M17 7 7 17" />,
  };

  return (
    <svg
      aria-hidden="true"
      className="ui-icon"
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      {paths[name]}
    </svg>
  );
}

function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "group-a" | "group-b" | "success" | "warning" | "danger" | "locked";
}) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

const teams = [
  ["Net Gains", "A"],
  ["Spike Lee", "A"],
  ["Block Party", "A"],
  ["Dig Dug", "A"],
  ["Set Point", "A"],
  ["Bump and Run", "A"],
  ["Ace Ventura", "B"],
  ["Pancake Patrol", "B"],
  ["Sand Bags", "B"],
  ["Libero Lions", "B"],
  ["Court Jesters", "B"],
  ["Dink Floyd", "B"],
] as const;

function GroupSelect({ group, label }: { group: "A" | "B"; label: string }) {
  return (
    <div className={`select-wrap select-wrap--group-${group.toLowerCase()}`}>
      <select aria-label={`Group for ${label}`} defaultValue={`Group ${group}`}>
        <option>Group A</option>
        <option>Group B</option>
        <option>Unassigned</option>
      </select>
      <Icon name="chevron" size={14} />
    </div>
  );
}

function TeamRow({
  group,
  name,
  state,
}: {
  group: "A" | "B";
  name: string;
  state?: "saving" | "failed" | "loading" | "locked";
}) {
  return (
    <div className={`team-row ${state ? `is-${state}` : ""}`}>
      <span className="team-row__number" aria-hidden="true">
        {String(teams.findIndex(([team]) => team === name) + 1).padStart(2, "0")}
      </span>
      <label className="sr-only" htmlFor={`team-${name}`}>
        Team name
      </label>
      <input id={`team-${name}`} readOnly value={name} />
      <GroupSelect group={group} label={name} />
      {state ? (
        <span className={`row-state row-state--${state}`}>
          <Icon
            name={
              state === "saving" || state === "loading"
                ? "spinner"
                : state === "locked"
                  ? "lock"
                  : "warning"
            }
            size={15}
          />
          {state === "saving"
            ? "Saving"
            : state === "loading"
              ? "Loading"
              : state === "locked"
                ? "Locked"
                : "Save failed"}
        </span>
      ) : (
        <span />
      )}
      <button
        aria-label={`Delete ${name}`}
        className="icon-button has-tooltip"
        data-tooltip={`Delete ${name}`}
        type="button"
      >
        <Icon name="trash" />
      </button>
    </div>
  );
}

function CourtRow({
  locked = false,
  name,
  state,
}: {
  locked?: boolean;
  name: string;
  state?: "saving" | "failed";
}) {
  return (
    <div className="court-row">
      <span className="row-symbol">
        <Icon name="court" />
      </span>
      <label className="sr-only" htmlFor={`court-${name}`}>
        Court name
      </label>
      <input id={`court-${name}`} readOnly value={name} />
      {state ? (
        <span className={`row-state row-state--${state}`}>
          <Icon name={state === "saving" ? "spinner" : "warning"} size={15} />
          {state === "saving" ? "Saving" : "Save failed"}
        </span>
      ) : (
        <span />
      )}
      <button
        aria-label={locked ? `${name} cannot be deleted` : `Delete ${name}`}
        className="icon-button has-tooltip"
        data-tooltip={locked ? "Active assignment" : `Delete ${name}`}
        disabled={locked}
        type="button"
      >
        <Icon name={locked ? "lock" : "trash"} />
      </button>
    </div>
  );
}

function SetupWorkspace() {
  return (
    <section className="setup-shell" aria-labelledby="tournament-title">
      <header className="topbar">
        <div className="brand-mark">VM</div>
        <div className="brand-copy">
          <h1>Volleyball Tournament Manager</h1>
          <span>Organizer</span>
        </div>
        <button
          aria-label="More organizer options"
          className="icon-button has-tooltip"
          data-tooltip="More options"
          type="button"
        >
          <Icon name="more" />
        </button>
      </header>

      <div className="page-head">
        <div>
          <p className="breadcrumb">Tournament setup</p>
          <h2 id="tournament-title">V-Town Mixed Open</h2>
          <p>Prepare teams, groups, and courts before starting play.</p>
        </div>
        <Badge tone="warning">Preparation</Badge>
      </div>

      <div className="workspace">
        <div className="workspace__main">
          <section className="plain-section" aria-labelledby="teams-title">
            <div className="section-head">
              <div>
                <h3 id="teams-title">Teams</h3>
                <p>12 teams split evenly between two groups.</p>
              </div>
              <button className="button button--secondary button--small" type="button">
                <Icon name="plus" /> Add team
              </button>
            </div>
            <div className="column-head" aria-hidden="true">
              <span>No.</span>
              <span>Team name</span>
              <span>Group</span>
              <span>Status</span>
              <span />
            </div>
            <div className="divided-list">
              {teams.map(([name, group]) => (
                <TeamRow group={group} key={name} name={name} />
              ))}
            </div>
            <div className="inline-add">
              <div className="field">
                <label htmlFor="new-team">New team name</label>
                <input id="new-team" placeholder="Enter a unique team name" readOnly />
              </div>
              <button className="button button--secondary" type="button">
                Add team
              </button>
            </div>
          </section>

          <section className="group-strip" aria-labelledby="groups-title">
            <div>
              <h3 id="groups-title">Groups</h3>
              <p>Both groups meet the required size.</p>
            </div>
            <div className="group-count group-count--a">
              <Badge tone="group-a">A</Badge>
              <span>6 teams</span>
            </div>
            <div className="group-count group-count--b">
              <Badge tone="group-b">B</Badge>
              <span>6 teams</span>
            </div>
          </section>

          <section className="plain-section" aria-labelledby="courts-title">
            <div className="section-head">
              <div>
                <h3 id="courts-title">Courts</h3>
                <p>Courts remain editable after the group stage starts.</p>
              </div>
              <button className="button button--secondary button--small" type="button">
                <Icon name="plus" /> Add court
              </button>
            </div>
            <div className="divided-list">
              <CourtRow name="Court 1" />
              <CourtRow name="Court 2" />
              <CourtRow name="Court 3" />
            </div>
            <div className="inline-add">
              <div className="field">
                <label htmlFor="new-court">New court name</label>
                <input id="new-court" placeholder="Enter a unique court name" readOnly />
              </div>
              <button className="button button--secondary" type="button">
                Add court
              </button>
            </div>
          </section>
        </div>

        <aside className="readiness-panel">
          <div className="readiness-panel__title">
            <span className="ready-mark">
              <Icon name="check" />
            </span>
            <div>
              <h3>Ready to start</h3>
              <p>Every setup check has passed.</p>
            </div>
          </div>
          <ul className="check-list">
            <li>
              <Icon name="check" size={15} />
              <span>
                <strong>12 teams</strong>
                <small>Within the 10–12 team limit</small>
              </span>
            </li>
            <li>
              <Icon name="check" size={15} />
              <span>
                <strong>Groups are balanced</strong>
                <small>Group A: 6 · Group B: 6</small>
              </span>
            </li>
            <li>
              <Icon name="check" size={15} />
              <span>
                <strong>3 courts available</strong>
                <small>All court names are unique</small>
              </span>
            </li>
            <li>
              <Icon name="check" size={15} />
              <span>
                <strong>All changes saved</strong>
              </span>
            </li>
          </ul>
          <div className="start-area">
            <h4>Start group stage</h4>
            <p>Team names and groups become read-only. Courts remain editable.</p>
            <button className="button button--primary button--full" type="button">
              Start group stage
            </button>
            <small>This does not create matches or advance later stages.</small>
          </div>
        </aside>
      </div>
    </section>
  );
}

function ValidationExamples() {
  return (
    <section className="reference-block" aria-labelledby="validation-title">
      <div className="reference-block__head">
        <h3 id="validation-title">Validation in context</h3>
        <p>Entered values remain visible until the issue is corrected.</p>
      </div>

      <div className="example-section">
        <h4>Teams</h4>
        <div className="divided-list">
          <div className="team-row team-row--error">
            <span className="team-row__number">12</span>
            <input aria-label="Team name" readOnly value="Dink Floyd" />
            <div className="field field--error">
              <select aria-label="Group for Dink Floyd" defaultValue="Unassigned">
                <option>Unassigned</option>
                <option>Group A</option>
                <option>Group B</option>
              </select>
              <small>Dink Floyd has no group. Choose Group A or Group B.</small>
            </div>
            <span />
            <button aria-label="Delete Dink Floyd" className="icon-button" type="button">
              <Icon name="trash" />
            </button>
          </div>
          <div className="team-row team-row--error">
            <span className="team-row__number">13</span>
            <div className="field field--error">
              <input aria-label="Team name" readOnly value="Net Gains" />
              <small>“Net Gains” is already in use. Enter a unique team name.</small>
            </div>
            <GroupSelect group="A" label="duplicate Net Gains" />
            <span />
            <button aria-label="Delete duplicate Net Gains" className="icon-button" type="button">
              <Icon name="trash" />
            </button>
          </div>
          <div className="team-row team-row--error">
            <span className="team-row__number">14</span>
            <div className="field field--error">
              <input aria-label="Empty team name" readOnly value="" />
              <small>Enter a team name before saving.</small>
            </div>
            <GroupSelect group="B" label="unnamed team" />
            <span />
            <button aria-label="Delete unnamed team" className="icon-button" type="button">
              <Icon name="trash" />
            </button>
          </div>
        </div>
      </div>

      <div className="example-section">
        <h4>Courts</h4>
        <div className="divided-list">
          <div className="court-row court-row--error">
            <span className="row-symbol">
              <Icon name="court" />
            </span>
            <div className="field field--error">
              <input aria-label="Court name" readOnly value="Court 1" />
              <small>“Court 1” is already in use. Enter a unique court name.</small>
            </div>
            <span />
            <button aria-label="Delete duplicate Court 1" className="icon-button" type="button">
              <Icon name="trash" />
            </button>
          </div>
          <div className="court-row court-row--error">
            <span className="row-symbol">
              <Icon name="court" />
            </span>
            <div className="field field--error">
              <input aria-label="Empty court name" readOnly value="" />
              <small>Enter a court name before saving.</small>
            </div>
            <span />
            <button aria-label="Delete unnamed court" className="icon-button" type="button">
              <Icon name="trash" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function StateReference() {
  return (
    <section className="state-reference" aria-labelledby="states-title">
      <div className="state-reference__head">
        <div>
          <h2 id="states-title">Setup state reference</h2>
          <p>Non-default states appear beside the row or action they affect.</p>
        </div>
        <div className="supported-splits" aria-label="Supported group splits">
          <span>
            <strong>10</strong> teams · 5+5
          </span>
          <span>
            <strong>11</strong> teams · 5+6
          </span>
          <span>
            <strong>12</strong> teams · 6+6
          </span>
        </div>
      </div>

      <ValidationExamples />

      <section className="reference-block" aria-labelledby="save-states-title">
        <div className="reference-block__head">
          <h3 id="save-states-title">Row states and dependent data</h3>
          <p>Only the affected row is unavailable while it saves.</p>
        </div>
        <div className="example-section">
          <div className="divided-list">
            <TeamRow group="A" name="Block Party" state="saving" />
            <TeamRow group="B" name="Sand Bags" state="failed" />
            <TeamRow group="B" name="Court Jesters" state="loading" />
            <TeamRow group="A" name="Dig Dug" state="locked" />
            <CourtRow name="Court 2" state="saving" />
            <CourtRow locked name="Court 3" />
          </div>
          <div className="inline-message inline-message--danger">
            <Icon name="warning" />
            <span>
              <strong>Sand Bags was not saved.</strong> The entered name is still available. Try
              again.
            </span>
          </div>
          <div className="inline-message inline-message--locked">
            <Icon name="lock" />
            <span>
              <strong>Court 3 cannot be deleted.</strong> It has an active assignment. Remove that
              assignment first.
            </span>
          </div>
          <div className="inline-message inline-message--danger">
            <Icon name="warning" />
            <span>
              <strong>Group assignment conflict.</strong> Sand Bags changed elsewhere. Review its
              current group and try again.
            </span>
          </div>
        </div>
      </section>

      <section className="reference-block" aria-labelledby="readiness-states-title">
        <div className="reference-block__head">
          <h3 id="readiness-states-title">Readiness and stage transition</h3>
          <p>Blockers name the exact team, group, or court that needs attention.</p>
        </div>
        <div className="readiness-states">
          <div className="empty-panel">
            <span className="row-symbol">
              <Icon name="team" />
            </span>
            <div>
              <h4>No teams yet</h4>
              <p>Add 10–12 teams, assign each to a group, then add at least one court.</p>
            </div>
            <button className="button button--primary" type="button">
              Add first team
            </button>
          </div>
          <div className="transition-row">
            <Badge tone="warning">Incomplete</Badge>
            <div>
              <strong>Setup has 3 blockers</strong>
              <ul>
                <li>Dink Floyd has no group.</li>
                <li>Group A has 4 teams and Group B has 6. Move one team to Group A.</li>
                <li>Add at least one court.</li>
              </ul>
            </div>
            <button className="button button--primary" disabled type="button">
              Start group stage
            </button>
          </div>
          <div className="transition-row">
            <Badge tone="success">Ready</Badge>
            <div>
              <strong>All setup checks passed</strong>
              <p>Team names and group membership will become read-only.</p>
            </div>
            <button className="button button--primary" type="button">
              Start group stage
            </button>
          </div>
          <div className="transition-row">
            <Badge>Saving</Badge>
            <div>
              <strong>Starting group stage…</strong>
              <p>Setup controls are temporarily unavailable.</p>
            </div>
            <button className="button button--primary" disabled type="button">
              <Icon name="spinner" /> Starting…
            </button>
          </div>
          <div className="transition-row">
            <Badge tone="danger">Failed</Badge>
            <div>
              <strong>Group stage was not started</strong>
              <p>Dink Floyd became unassigned before the request completed. Review setup.</p>
            </div>
            <button className="button button--secondary" type="button">
              Review setup
            </button>
          </div>
          <div className="transition-row">
            <Badge tone="locked">Started</Badge>
            <div>
              <strong>Group stage is active</strong>
              <p>Teams and groups are read-only. Permitted court actions remain available.</p>
            </div>
            <button className="button button--secondary" type="button">
              Manage courts
            </button>
          </div>
        </div>
      </section>

      <section className="reference-block" aria-labelledby="confirm-title">
        <div className="reference-block__head">
          <h3 id="confirm-title">Destructive confirmation</h3>
          <p>Deletion always identifies the affected record and states that there is no undo.</p>
        </div>
        <div className="confirmation-layout">
          <div className="inline-confirm">
            <div>
              <strong>Delete Court 2?</strong>
              <p>Court 2 will be removed from this tournament. There is no undo.</p>
            </div>
            <div>
              <button className="button button--tertiary button--small" type="button">
                Cancel
              </button>
              <button className="button button--danger button--small" type="button">
                Delete court
              </button>
            </div>
          </div>
          <div className="dialog-demo" role="group" aria-label="Static confirmation dialog">
            <span className="dialog-demo__icon">
              <Icon name="trash" />
            </span>
            <h4>Delete “Net Gains”?</h4>
            <p>This removes Net Gains and its Group A assignment. The deletion cannot be undone.</p>
            <div>
              <button className="button button--secondary" type="button">
                Cancel
              </button>
              <button className="button button--danger" type="button">
                Delete team
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="component-strip" aria-labelledby="components-title">
        <h3 id="components-title">Control states</h3>
        <div className="component-strip__row">
          <button className="button button--primary" type="button">
            Primary
          </button>
          <button className="button button--secondary" type="button">
            Secondary
          </button>
          <button className="button button--tertiary" type="button">
            Tertiary
          </button>
          <button className="button button--danger" type="button">
            Destructive
          </button>
          <button className="button button--primary" disabled type="button">
            Disabled
          </button>
          <button className="button button--primary" type="button">
            <Icon name="spinner" /> Loading
          </button>
          <button
            aria-label="Delete row"
            className="icon-button has-tooltip tooltip-visible"
            data-tooltip="Delete row"
            type="button"
          >
            <Icon name="trash" />
          </button>
        </div>
        <div className="component-strip__row">
          <Badge tone="group-a">Group A</Badge>
          <Badge tone="group-b">Group B</Badge>
          <Badge>Court 2</Badge>
          <Badge>Provisional</Badge>
          <Badge tone="danger">Forfeit</Badge>
          <Badge tone="locked">Locked</Badge>
          <Badge tone="success">Success</Badge>
          <Badge tone="warning">Warning</Badge>
          <Badge tone="danger">Danger</Badge>
        </div>
        <div className="control-examples">
          <div className="field">
            <label htmlFor="sample-text">Text input</label>
            <input id="sample-text" readOnly value="Net Gains" />
            <small>Use a unique team name.</small>
          </div>
          <div className="field">
            <label htmlFor="sample-select">Select</label>
            <select id="sample-select" defaultValue="Group A">
              <option>Group A</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="sample-number">Number input</label>
            <input id="sample-number" inputMode="numeric" readOnly type="number" value="6" />
          </div>
          <div className="field">
            <label htmlFor="sample-disabled">Disabled input</label>
            <input disabled id="sample-disabled" value="Locked value" />
          </div>
        </div>
      </section>
    </section>
  );
}

export default function Home() {
  return (
    <main className="design-page">
      <SetupWorkspace />
      <StateReference />
      <footer className="page-footer">
        <p>
          Manage teams, courts, results, standings, and stage progression for one current
          mixed-volleyball tournament.
        </p>
      </footer>
    </main>
  );
}
