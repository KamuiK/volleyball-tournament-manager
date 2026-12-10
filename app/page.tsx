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
  tone?: "neutral" | "primary" | "success" | "warning" | "danger" | "locked";
}) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

const teams = [
  ["Harbor Six", "A", "saved"],
  ["Northside", "A", ""],
  ["Cedar United", "A", ""],
  ["Setters Union", "A", "saving"],
  ["Parkside", "A", ""],
  ["Blue Line", "B", ""],
  ["East Block", "B", ""],
  ["Atlas", "B", ""],
  ["High Five", "B", ""],
  ["Riverside", "B", ""],
  ["Volleyworks", "B", ""],
];

function TeamRow({ group, name, state }: { group: string; name: string; state: string }) {
  return (
    <div className="entity-row">
      <div className="entity-row__icon" aria-hidden="true">
        <Icon name="team" />
      </div>
      <div className="entity-row__name">
        <label className="sr-only" htmlFor={`team-${name}`}>
          Team name
        </label>
        <input id={`team-${name}`} readOnly value={name} />
      </div>
      <div className="entity-row__group">
        <label className="sr-only" htmlFor={`group-${name}`}>
          Group for {name}
        </label>
        <div className="select-wrap">
          <select id={`group-${name}`} defaultValue={`Group ${group}`}>
            <option>Group A</option>
            <option>Group B</option>
            <option>Unassigned</option>
          </select>
          <Icon name="chevron" size={14} />
        </div>
      </div>
      <div className="entity-row__state" aria-label={state || "No pending changes"}>
        {state === "saved" && (
          <span className="save-state save-state--success">
            <Icon name="check" size={14} /> Saved
          </span>
        )}
        {state === "saving" && (
          <span className="save-state">
            <Icon name="spinner" size={14} /> Saving
          </span>
        )}
      </div>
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

function CheckItem({
  children,
  detail,
  ready = true,
}: {
  children: React.ReactNode;
  detail: string;
  ready?: boolean;
}) {
  return (
    <li className="check-item">
      <span className={`check-item__icon ${ready ? "is-ready" : "is-blocked"}`}>
        <Icon name={ready ? "check" : "x"} size={14} />
      </span>
      <span>
        <strong>{children}</strong>
        <small>{detail}</small>
      </span>
    </li>
  );
}

function MainSetupScreen() {
  return (
    <section className="spec-section" aria-labelledby="workspace-title">
      <div className="spec-heading">
        <div>
          <p className="eyebrow">Primary screen · Valid setup</p>
          <h2 id="workspace-title">Tournament setup workspace</h2>
        </div>
        <Badge tone="success">11 teams · 5+6</Badge>
      </div>

      <div className="app-frame">
        <header className="app-topbar">
          <div className="brand-mark">VM</div>
          <div className="app-identity">
            <strong>Volleyball Tournament Manager</strong>
            <span>Organizer workspace</span>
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
            <div className="breadcrumb">
              Organizer <span>/</span> Setup
            </div>
            <h1>Riverside Mixed Cup</h1>
            <p>Prepare teams, groups, and courts before starting play.</p>
          </div>
          <Badge tone="warning">Preparation</Badge>
        </div>

        <div className="workspace">
          <div className="workspace__main">
            <section className="panel" aria-labelledby="teams-title">
              <div className="panel__head">
                <div>
                  <div className="title-line">
                    <span className="title-icon">
                      <Icon name="team" />
                    </span>
                    <h3 id="teams-title">Teams</h3>
                    <Badge>11 of 12</Badge>
                  </div>
                  <p>Add 10–12 unique teams and assign every team to a group.</p>
                </div>
                <button className="button button--secondary button--small" type="button">
                  <Icon name="plus" /> Add team
                </button>
              </div>
              <div className="table-labels" aria-hidden="true">
                <span>Team name</span>
                <span>Group</span>
                <span>Status</span>
                <span>Action</span>
              </div>
              <div className="entity-list">
                {teams.map(([name, group, state]) => (
                  <TeamRow group={group} key={name} name={name} state={state} />
                ))}
              </div>
              <div className="inline-add">
                <div className="field">
                  <label htmlFor="new-team">New team name</label>
                  <input id="new-team" placeholder="Enter a unique team name" readOnly />
                </div>
                <button className="button button--secondary" type="button">
                  <Icon name="plus" /> Add team
                </button>
              </div>
            </section>

            <section className="panel" aria-labelledby="groups-title">
              <div className="panel__head panel__head--compact">
                <div>
                  <div className="title-line">
                    <h3 id="groups-title">Groups</h3>
                    <Badge tone="success">Valid split</Badge>
                  </div>
                  <p>Group size may differ by one team.</p>
                </div>
              </div>
              <div className="group-summary">
                <div>
                  <span className="group-letter">A</span>
                  <span>
                    <strong>Group A</strong>
                    <small>5 teams</small>
                  </span>
                  <Badge tone="success">Ready</Badge>
                </div>
                <div>
                  <span className="group-letter">B</span>
                  <span>
                    <strong>Group B</strong>
                    <small>6 teams</small>
                  </span>
                  <Badge tone="success">Ready</Badge>
                </div>
              </div>
            </section>

            <section className="panel" aria-labelledby="courts-title">
              <div className="panel__head">
                <div>
                  <div className="title-line">
                    <span className="title-icon">
                      <Icon name="court" />
                    </span>
                    <h3 id="courts-title">Courts</h3>
                    <Badge>3 courts</Badge>
                  </div>
                  <p>Courts remain editable after the group stage starts.</p>
                </div>
                <button className="button button--secondary button--small" type="button">
                  <Icon name="plus" /> Add court
                </button>
              </div>
              <div className="court-list">
                {["Main Hall", "Court 2", "Training Hall"].map((court, index) => (
                  <div className="court-row" key={court}>
                    <span className="court-row__icon">
                      <Icon name="court" />
                    </span>
                    <div className="field field--row">
                      <label htmlFor={`court-${index}`}>Court name</label>
                      <input id={`court-${index}`} readOnly value={court} />
                    </div>
                    {index === 1 ? (
                      <span className="save-state save-state--success">
                        <Icon name="check" size={14} /> Saved
                      </span>
                    ) : (
                      <span />
                    )}
                    <button
                      aria-label={`Delete ${court}`}
                      className="icon-button has-tooltip"
                      data-tooltip={`Delete ${court}`}
                      type="button"
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="workspace__side">
            <section className="readiness-card">
              <div className="readiness-card__head">
                <div>
                  <p className="eyebrow">Readiness</p>
                  <h3>Ready to start</h3>
                </div>
                <span className="ready-ring">
                  <Icon name="check" />
                </span>
              </div>
              <ul className="check-list">
                <CheckItem detail="11 teams created">Team count</CheckItem>
                <CheckItem detail="All teams assigned">Group assignments</CheckItem>
                <CheckItem detail="Group A: 5 · Group B: 6">Group balance</CheckItem>
                <CheckItem detail="3 courts available">Courts</CheckItem>
                <CheckItem detail="No unsaved changes">Changes saved</CheckItem>
              </ul>
              <div className="start-box">
                <h4>Start group stage</h4>
                <p>Team names and group membership become read-only. Courts remain editable.</p>
                <button className="button button--primary button--full" type="button">
                  Start group stage
                </button>
                <small>This does not create matches or advance later stages.</small>
              </div>
            </section>
            <div className="note-card">
              <Icon name="info" />
              <p>
                <strong>Paper-first workflow</strong> Enter completed results after score sheets
                return to the organizer.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}

function Foundation() {
  const colors = [
    ["Background", "#F4F6F4"],
    ["Surface", "#FFFFFF"],
    ["Elevated", "#FFFFFF"],
    ["Border", "#D9E0DB"],
    ["Text", "#172019"],
    ["Secondary", "#5F6D63"],
    ["Disabled", "#9BA69E"],
    ["Primary", "#176B45"],
    ["Primary hover", "#115638"],
    ["Success", "#248457"],
    ["Warning", "#9A6700"],
    ["Danger", "#B42318"],
    ["Focus", "#2563EB"],
  ];

  return (
    <section className="spec-section" aria-labelledby="foundation-title">
      <div className="spec-heading">
        <div>
          <p className="eyebrow">Foundation</p>
          <h2 id="foundation-title">Semantic visual system</h2>
        </div>
        <p className="spec-heading__note">Light theme · system sans · 4px grid</p>
      </div>
      <div className="foundation-grid">
        <div className="foundation-card foundation-card--colors">
          <h3>Color tokens</h3>
          <div className="swatch-grid">
            {colors.map(([name, hex]) => (
              <div className="swatch" key={name}>
                <span style={{ background: hex }} />
                <small>{name}</small>
                <code>{hex}</code>
              </div>
            ))}
          </div>
        </div>
        <div className="foundation-card">
          <h3>Type scale</h3>
          <div className="type-samples">
            <p className="type-display">Tournament</p>
            <p className="type-page">Page title</p>
            <p className="type-section">Section title</p>
            <p className="type-body">Body — clear operational guidance.</p>
            <p className="type-secondary">Secondary text · metadata</p>
            <p className="type-label">LABEL / TABLE HEADER</p>
            <p className="type-caption">Caption and helper text</p>
            <p className="type-error">Error — explain what must be fixed.</p>
          </div>
        </div>
        <div className="foundation-card">
          <h3>Shape & state</h3>
          <dl className="token-list">
            <div>
              <dt>Spacing</dt>
              <dd>4 · 8 · 12 · 16 · 24 · 32 · 48</dd>
            </div>
            <div>
              <dt>Radius</dt>
              <dd>4 · 8 · 12px</dd>
            </div>
            <div>
              <dt>Border</dt>
              <dd>1px solid semantic border</dd>
            </div>
            <div>
              <dt>Shadow</dt>
              <dd>0 8px 24px / 7%</dd>
            </div>
            <div>
              <dt>Focus</dt>
              <dd>3px focus ring · 2px offset</dd>
            </div>
            <div>
              <dt>Touch</dt>
              <dd>44px primary target</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}

function Components() {
  return (
    <section className="spec-section" aria-labelledby="components-title">
      <div className="spec-heading">
        <div>
          <p className="eyebrow">Component inventory</p>
          <h2 id="components-title">Reusable operational patterns</h2>
        </div>
      </div>
      <div className="component-grid">
        <article className="component-card">
          <h3>Buttons</h3>
          <div className="component-stack component-stack--buttons">
            <button className="button button--primary" type="button">
              Primary action
            </button>
            <button className="button button--secondary" type="button">
              Secondary
            </button>
            <button className="button button--tertiary" type="button">
              Tertiary
            </button>
            <button className="button button--danger" type="button">
              Delete team
            </button>
            <button className="button button--primary" type="button">
              <Icon name="spinner" /> Saving
            </button>
            <button className="button button--primary" disabled type="button">
              Disabled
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
        </article>
        <article className="component-card">
          <h3>Inputs</h3>
          <div className="component-stack">
            <div className="field">
              <label htmlFor="sample-name">Text input</label>
              <input id="sample-name" readOnly value="Harbor Six" />
              <small>Use a unique team name.</small>
            </div>
            <div className="field field--error">
              <label htmlFor="sample-error">Validation error</label>
              <input id="sample-error" readOnly value="Harbor Six" aria-invalid="true" />
              <small>That team name is already in use.</small>
            </div>
            <div className="field">
              <label htmlFor="sample-select">Select</label>
              <div className="select-wrap">
                <select id="sample-select" defaultValue="Group A">
                  <option>Group A</option>
                </select>
                <Icon name="chevron" size={14} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="sample-number">Number input</label>
              <input id="sample-number" inputMode="numeric" readOnly type="number" value="6" />
            </div>
            <div className="field">
              <label htmlFor="sample-disabled">Disabled</label>
              <input id="sample-disabled" disabled value="Locked value" />
            </div>
          </div>
        </article>
        <article className="component-card">
          <h3>Badges & feedback</h3>
          <div className="badge-board">
            <Badge tone="primary">Group A</Badge>
            <Badge>Court 2</Badge>
            <Badge>Provisional</Badge>
            <Badge tone="danger">Forfeit</Badge>
            <Badge tone="locked">Locked</Badge>
            <Badge tone="success">Saved</Badge>
            <Badge tone="warning">Warning</Badge>
            <Badge tone="danger">Conflict</Badge>
          </div>
          <div className="feedback feedback--loading">
            <Icon name="spinner" /> Loading setup…
          </div>
          <div className="feedback feedback--success">
            <Icon name="check" /> Court name saved.
          </div>
          <div className="feedback feedback--danger">
            <Icon name="warning" /> Save failed. Your entered name is still available.
          </div>
          <div className="feedback feedback--locked">
            <Icon name="lock" /> Team editing is locked after the group stage starts.
          </div>
        </article>
        <article className="component-card">
          <h3>Destructive confirmation</h3>
          <div className="dialog-demo" role="group" aria-label="Static dialog specimen">
            <span className="dialog-demo__icon">
              <Icon name="trash" />
            </span>
            <h4>Delete “Harbor Six”?</h4>
            <p>This removes the team and its Group A assignment. This cannot be undone.</p>
            <div>
              <button className="button button--secondary" type="button">
                Cancel
              </button>
              <button className="button button--danger" type="button">
                Delete team
              </button>
            </div>
          </div>
          <div className="inline-confirm">
            <p>
              <strong>Delete Court 3?</strong> The court will be removed. There is no undo.
            </p>
            <div>
              <button className="button button--tertiary button--small" type="button">
                Cancel
              </button>
              <button className="button button--danger button--small" type="button">
                Delete court
              </button>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}

function StateBoard() {
  return (
    <section className="spec-section" aria-labelledby="states-title">
      <div className="spec-heading">
        <div>
          <p className="eyebrow">Screen and edge states</p>
          <h2 id="states-title">Setup state matrix</h2>
        </div>
        <p className="spec-heading__note">Specific guidance stays next to the affected control.</p>
      </div>
      <div className="state-grid">
        <article className="state-card">
          <div className="state-card__head">
            <Badge>Empty setup</Badge>
            <span>0 teams · 0 courts</span>
          </div>
          <div className="empty-state">
            <span>
              <Icon name="team" />
            </span>
            <h3>No teams yet</h3>
            <p>Add 10–12 teams, assign them to two groups, then add at least one court.</p>
            <button className="button button--primary" type="button">
              <Icon name="plus" /> Add first team
            </button>
          </div>
        </article>
        <article className="state-card">
          <div className="state-card__head">
            <Badge tone="warning">Partial setup</Badge>
            <span>8 teams · 1 court</span>
          </div>
          <h3>3 blockers</h3>
          <ul className="blocker-list">
            <li>
              <Icon name="x" /> Add at least 2 more teams.
            </li>
            <li>
              <Icon name="x" /> Assign Riverside to a group.
            </li>
            <li>
              <Icon name="x" /> Group A has 3 teams; it needs 5–6.
            </li>
          </ul>
          <button className="button button--primary button--full" disabled type="button">
            Start group stage
          </button>
        </article>
        <article className="state-card">
          <div className="state-card__head">
            <Badge tone="success">Valid setup</Badge>
            <span>Supported splits</span>
          </div>
          <div className="split-options">
            <div>
              <strong>10 teams</strong>
              <span>5 + 5</span>
              <Icon name="check" />
            </div>
            <div>
              <strong>11 teams</strong>
              <span>5 + 6</span>
              <Icon name="check" />
            </div>
            <div>
              <strong>12 teams</strong>
              <span>6 + 6</span>
              <Icon name="check" />
            </div>
          </div>
        </article>
        <article className="state-card">
          <div className="state-card__head">
            <Badge tone="danger">Invalid group size</Badge>
            <span>10 teams · 4+6</span>
          </div>
          <div className="feedback feedback--danger">
            <Icon name="warning" />
            <span>
              <strong>Groups are not balanced.</strong> Move one team from Group B to Group A to
              create a 5+5 split.
            </span>
          </div>
          <div className="mini-groups">
            <span>
              Group A <strong>4</strong>
            </span>
            <span>
              Group B <strong>6</strong>
            </span>
          </div>
        </article>
        <article className="state-card">
          <div className="state-card__head">
            <Badge tone="warning">Unassigned team</Badge>
            <span>Row-level issue</span>
          </div>
          <div className="mini-row">
            <span>Riverside</span>
            <div className="field field--error">
              <label htmlFor="unassigned-group">Group</label>
              <select id="unassigned-group" defaultValue="Unassigned">
                <option>Unassigned</option>
              </select>
              <small>Choose Group A or Group B.</small>
            </div>
          </div>
        </article>
        <article className="state-card">
          <div className="state-card__head">
            <Badge tone="danger">Team name errors</Badge>
            <span>Values retained</span>
          </div>
          <div className="field field--error">
            <label htmlFor="duplicate-team">Team name</label>
            <input id="duplicate-team" readOnly value="Atlas" />
            <small>“Atlas” is already in use. Enter a unique team name.</small>
          </div>
          <div className="field field--error">
            <label htmlFor="empty-team">Team name</label>
            <input id="empty-team" readOnly value="" />
            <small>Enter a team name before saving.</small>
          </div>
        </article>
        <article className="state-card">
          <div className="state-card__head">
            <Badge tone="danger">Court name errors</Badge>
            <span>Values retained</span>
          </div>
          <div className="field field--error">
            <label htmlFor="duplicate-court">Court name</label>
            <input id="duplicate-court" readOnly value="Main Hall" />
            <small>“Main Hall” is already in use. Enter a unique court name.</small>
          </div>
          <div className="field field--error">
            <label htmlFor="empty-court">Court name</label>
            <input id="empty-court" readOnly value="" />
            <small>Enter a court name before saving.</small>
          </div>
        </article>
        <article className="state-card">
          <div className="state-card__head">
            <Badge tone="locked">Dependent data</Badge>
            <span>Deletion unavailable</span>
          </div>
          <div className="locked-row">
            <Icon name="court" />
            <span>
              <strong>Main Hall</strong>
              <small>Active assignment: Group A · Match 3</small>
            </span>
            <button aria-label="Delete Main Hall" className="icon-button" disabled type="button">
              <Icon name="lock" />
            </button>
          </div>
          <p className="state-help">
            Main Hall cannot be deleted while it has an active court assignment. Remove the
            assignment first.
          </p>
        </article>
        <article className="state-card">
          <div className="state-card__head">
            <Badge tone="danger">Conflict</Badge>
            <span>Stale setup</span>
          </div>
          <div className="feedback feedback--danger">
            <Icon name="warning" />
            <span>
              <strong>Group assignment was not saved.</strong> This team changed elsewhere. Review
              its current group and try again.
            </span>
          </div>
          <button className="button button--secondary" type="button">
            Review current value
          </button>
        </article>
      </div>
    </section>
  );
}

function StartStates() {
  return (
    <section className="spec-section" aria-labelledby="start-states-title">
      <div className="spec-heading">
        <div>
          <p className="eyebrow">Stage transition</p>
          <h2 id="start-states-title">Start group stage variants</h2>
        </div>
      </div>
      <div className="transition-grid">
        <article className="transition-card transition-card--ready">
          <Badge tone="success">Ready</Badge>
          <h3>All setup checks passed</h3>
          <p>Starting locks team names and group membership.</p>
          <button className="button button--primary button--full" type="button">
            Start group stage
          </button>
        </article>
        <article className="transition-card">
          <Badge tone="warning">Incomplete</Badge>
          <h3>2 blockers remain</h3>
          <ul className="blocker-list">
            <li>
              <Icon name="x" /> Assign Riverside to a group.
            </li>
            <li>
              <Icon name="x" /> Add at least one court.
            </li>
          </ul>
          <button className="button button--primary button--full" disabled type="button">
            Start group stage
          </button>
        </article>
        <article className="transition-card">
          <Badge>Saving</Badge>
          <h3>Starting group stage…</h3>
          <p>Keep this page open. Setup controls are temporarily unavailable.</p>
          <button className="button button--primary button--full" disabled type="button">
            <Icon name="spinner" /> Starting…
          </button>
        </article>
        <article className="transition-card">
          <Badge tone="danger">Failed</Badge>
          <h3>Group stage not started</h3>
          <p>Setup changed before the request completed. Review the blockers and try again.</p>
          <button className="button button--secondary button--full" type="button">
            Review setup
          </button>
        </article>
        <article className="transition-card transition-card--started">
          <Badge tone="locked">Started</Badge>
          <h3>Group stage is active</h3>
          <p>Team names and groups are read-only. Permitted court actions remain available.</p>
          <div className="locked-team">
            <Icon name="lock" />
            <span>
              <strong>Harbor Six</strong>
              <small>Group A · read-only</small>
            </span>
            <Badge tone="locked">Locked</Badge>
          </div>
        </article>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <main className="design-page">
      <header className="design-intro">
        <div className="design-intro__tag">UI foundation · Developer handoff</div>
        <h1>Volleyball Tournament Manager</h1>
        <p>
          Manage teams, courts, results, standings, and stage progression for one current
          mixed-volleyball tournament, starting with a fast, low-error setup workspace.
        </p>
        <div className="design-intro__meta">
          <span>Static screen specification</span>
          <span>320px minimum</span>
          <span>Light theme</span>
        </div>
      </header>
      <Foundation />
      <MainSetupScreen />
      <Components />
      <StateBoard />
      <StartStates />
      <footer className="design-footer">
        <p>
          <strong>Scope note:</strong> This foundation covers tournament setup only. Scheduling,
          live scoring, rosters, statistics, notifications, exports, and automatic stage progression
          are intentionally excluded.
        </p>
      </footer>
    </main>
  );
}
