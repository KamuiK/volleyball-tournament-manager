import "../tournament-setup.css";
import "./group-matches.css";

type IconName =
  | "check"
  | "chevron"
  | "court"
  | "info"
  | "lock"
  | "more"
  | "move"
  | "spinner"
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
    move: (
      <>
        <path d="M7 7h11l-3-3M18 7l-3 3" />
        <path d="M17 17H6l3 3M6 17l3-3" />
      </>
    ),
    spinner: <path d="M20 12a8 8 0 1 1-2.34-5.66" />,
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

type MatchState =
  | "assigned"
  | "saving"
  | "saved"
  | "failed"
  | "team-conflict"
  | "court-conflict"
  | "no-courts"
  | "moving"
  | "removing"
  | "completed"
  | "forfeit";

type MatchRowProps = {
  away: string;
  court?: string;
  group: "A" | "B";
  home: string;
  result?: string;
  state?: MatchState;
};

function CourtSelect({
  disabled = false,
  id,
  mode = "assign",
  value,
}: {
  disabled?: boolean;
  id: string;
  mode?: "assign" | "move" | "none-free";
  value?: string;
}) {
  return (
    <div className="match-select">
      <label className="sr-only" htmlFor={id}>
        {mode === "move" ? "Move match to court" : "Assign match to court"}
      </label>
      <div className="select-wrap">
        <select
          defaultValue={mode === "none-free" ? "No courts free" : (value ?? "")}
          disabled={disabled}
          id={id}
        >
          {mode === "none-free" ? (
            <option>No courts free</option>
          ) : (
            <>
              <option value="">{mode === "move" ? "Move to…" : "Assign court…"}</option>
              <option>Court 1</option>
              <option>Court 2</option>
              <option>Court 3</option>
            </>
          )}
        </select>
        <Icon name={mode === "none-free" ? "lock" : "chevron"} size={14} />
      </div>
    </div>
  );
}

function MatchRow({ away, court, group, home, result, state }: MatchRowProps) {
  const id = `${home}-${away}`.replaceAll(" ", "-").toLowerCase();
  const unavailable = state === "saving" || state === "no-courts";
  const completed = state === "completed" || state === "forfeit";

  const row = (
    <div className={`match-row ${state ? `match-row--${state}` : ""}`}>
      <div className="match-teams">
        <strong>{home}</strong>
        <span>vs</span>
        <strong>{away}</strong>
      </div>
      <Badge tone={group === "A" ? "group-a" : "group-b"}>Group {group}</Badge>
      <div className="match-status">
        {state === "assigned" && court && <Badge>{court}</Badge>}
        {state === "saving" && (
          <span className="row-state">
            <Icon name="spinner" size={15} /> Saving
          </span>
        )}
        {state === "saved" && (
          <span className="row-state row-state--saved">
            <Icon name="check" size={15} /> Saved
          </span>
        )}
        {state === "failed" && (
          <span className="row-state row-state--failed">
            <Icon name="warning" size={15} /> Save failed
          </span>
        )}
        {state === "moving" && court && <Badge>{court}</Badge>}
        {state === "removing" && court && <Badge>{court}</Badge>}
        {state === "completed" && <Badge tone="success">Completed</Badge>}
        {state === "forfeit" && <Badge tone="danger">Forfeit</Badge>}
      </div>
      {completed ? (
        <div className="match-result">
          <strong>{result}</strong>
          <span>{court}</span>
        </div>
      ) : (
        <CourtSelect
          disabled={unavailable}
          id={`court-${id}`}
          mode={
            state === "no-courts"
              ? "none-free"
              : state === "assigned" || state === "moving" || state === "removing"
                ? "move"
                : "assign"
          }
          value={state === "moving" ? "Court 3" : undefined}
        />
      )}
      <div className="match-actions">
        {(state === "assigned" || state === "moving") && (
          <>
            <button
              aria-label={`Move ${home} vs ${away} to another court`}
              className="icon-button has-tooltip"
              data-tooltip="Move assignment"
              type="button"
            >
              <Icon name="move" />
            </button>
            <button
              aria-label={`Remove court assignment from ${home} vs ${away}`}
              className="icon-button has-tooltip"
              data-tooltip="Remove assignment"
              type="button"
            >
              <Icon name="x" />
            </button>
          </>
        )}
      </div>
    </div>
  );

  if (
    state !== "failed" &&
    state !== "team-conflict" &&
    state !== "court-conflict" &&
    state !== "no-courts" &&
    state !== "moving" &&
    state !== "removing" &&
    state !== "forfeit"
  ) {
    return row;
  }

  return (
    <div className="match-row-context">
      {row}
      {state === "failed" && (
        <div className="inline-message inline-message--danger">
          <Icon name="warning" />
          <span>
            <strong>Net Gains vs Set Point was not assigned.</strong> Court 3 is still free. Try
            again.
          </span>
        </div>
      )}
      {state === "team-conflict" && (
        <div className="inline-message inline-message--danger">
          <Icon name="warning" />
          <span>
            <strong>Spike Lee already has an uncompleted match on Court 2.</strong> Complete or
            remove it first.
          </span>
        </div>
      )}
      {state === "court-conflict" && (
        <div className="inline-message inline-message--danger">
          <Icon name="warning" />
          <span>
            <strong>Court 1 is already assigned to Net Gains vs Ace Ventura.</strong> Choose a free
            court.
          </span>
        </div>
      )}
      {state === "no-courts" && (
        <div className="inline-message inline-message--locked">
          <Icon name="lock" />
          <span>
            <strong>No court is free.</strong> Courts 1–3 each have an uncompleted assigned match.
            Complete a result or remove an assignment first.
          </span>
        </div>
      )}
      {state === "moving" && (
        <div className="inline-message inline-message--success">
          <Icon name="check" />
          <span>
            <strong>Court 3 is free.</strong> Moving this match releases Court 2.
          </span>
        </div>
      )}
      {state === "removing" && (
        <div className="inline-confirm">
          <div>
            <strong>Remove the Court 2 assignment?</strong>
            <p>
              Spike Lee vs Block Party will become unassigned. Court 2 and both teams will be
              available immediately.
            </p>
          </div>
          <div>
            <button className="button button--tertiary button--small" type="button">
              Cancel
            </button>
            <button className="button button--danger button--small" type="button">
              Remove assignment
            </button>
          </div>
        </div>
      )}
      {state === "forfeit" && (
        <div className="inline-message">
          <Icon name="info" />
          <span>
            Ace Ventura wins by forfeit. Court 2 and both teams have been released for another
            assignment.
          </span>
        </div>
      )}
    </div>
  );
}

function Round({ children, number }: { children: React.ReactNode; number: number }) {
  return (
    <section className="round-section" aria-labelledby={`round-${number}`}>
      <div className="round-head">
        <h3 id={`round-${number}`}>Round {number}</h3>
        <span>6 matches</span>
      </div>
      <div className="match-columns" aria-hidden="true">
        <span>Match</span>
        <span>Group</span>
        <span>Status</span>
        <span>Court</span>
        <span>Actions</span>
      </div>
      <div className="divided-list">{children}</div>
    </section>
  );
}

function CourtAvailability() {
  return (
    <aside className="readiness-panel court-panel">
      <div className="readiness-panel__title">
        <span className="ready-mark">
          <Icon name="court" />
        </span>
        <div>
          <h3>Court availability</h3>
          <p>3 courts · all occupied</p>
        </div>
      </div>
      <div className="court-availability divided-list">
        <div className="availability-row">
          <div>
            <strong>Court 1</strong>
            <Badge tone="warning">Occupied</Badge>
          </div>
          <p>Net Gains vs Ace Ventura</p>
          <small>Group A · Round 1</small>
        </div>
        <div className="availability-row">
          <div>
            <strong>Court 2</strong>
            <Badge tone="warning">Occupied</Badge>
          </div>
          <p>Spike Lee vs Bump and Run</p>
          <small>Group A · Round 2</small>
        </div>
        <div className="availability-row">
          <div>
            <strong>Court 3</strong>
            <Badge tone="warning">Occupied</Badge>
          </div>
          <p>Pancake Patrol vs Dink Floyd</p>
          <small>Group B · Round 1</small>
        </div>
      </div>
      <div className="rules-panel">
        <h4>Assignment rules</h4>
        <ul>
          <li>One uncompleted match per court.</li>
          <li>One uncompleted assigned match per team.</li>
          <li>Saving a result or forfeit releases the court and teams.</li>
          <li>Completed matches retain their court name.</li>
        </ul>
      </div>
    </aside>
  );
}

function ListStates() {
  return (
    <section className="list-states" aria-labelledby="list-states-title">
      <h2 id="list-states-title">Match list states</h2>
      <div className="empty-state-row">
        <Badge tone="locked">Preparation</Badge>
        <div>
          <strong>Group stage has not started</strong>
          <p>Matches will appear after the organizer starts the group stage.</p>
        </div>
      </div>
      <div className="empty-state-row">
        <Badge tone="success">Complete</Badge>
        <div>
          <strong>All group matches are completed</strong>
          <p>There are no uncompleted group matches to assign.</p>
        </div>
      </div>
      <div className="empty-state-row">
        <span className="loading-mark">
          <Icon name="spinner" />
        </span>
        <div>
          <strong>Loading group matches…</strong>
          <p>Court assignments will appear with the match list.</p>
        </div>
      </div>
    </section>
  );
}

function FiveTeamExample() {
  return (
    <section className="five-team-example" aria-labelledby="five-team-title">
      <div className="round-head">
        <div>
          <h2 id="five-team-title">Five-team group · Round 1</h2>
          <p>Two matches and one bye</p>
        </div>
      </div>
      <div className="divided-list">
        <div className="example-match-row">
          <strong>Net Gains</strong>
          <span>vs</span>
          <strong>Spike Lee</strong>
          <Badge tone="group-a">Group A</Badge>
        </div>
        <div className="example-match-row">
          <strong>Block Party</strong>
          <span>vs</span>
          <strong>Dig Dug</strong>
          <Badge tone="group-a">Group A</Badge>
        </div>
        <div className="bye-row">
          <span>Bye</span>
          <strong>Set Point</strong>
        </div>
      </div>
    </section>
  );
}

export default function GroupMatchesPage() {
  return (
    <main className="design-page group-matches-page">
      <section className="setup-shell" aria-labelledby="matches-title">
        <header className="topbar">
          <div className="brand-mark">VM</div>
          <div className="brand-copy">
            <h1>Volleyball Tournament Manager</h1>
            <span>V-Town Mixed Open</span>
          </div>
          <button
            aria-label="More options"
            className="icon-button has-tooltip"
            data-tooltip="More options"
            type="button"
          >
            <Icon name="more" />
          </button>
        </header>

        <div className="page-head">
          <div>
            <p className="breadcrumb">Group matches</p>
            <h2 id="matches-title">Matches and court assignment</h2>
            <p>Assign uncompleted matches to an available court.</p>
          </div>
          <Badge tone="success">Group stage</Badge>
        </div>

        <div className="matches-workspace">
          <div className="matches-main">
            <Round number={1}>
              <MatchRow away="Bump and Run" group="A" home="Net Gains" />
              <MatchRow
                away="Dink Floyd"
                court="Court 3"
                group="B"
                home="Pancake Patrol"
                state="assigned"
              />
              <MatchRow
                away="Set Point"
                court="Court 1"
                group="A"
                home="Spike Lee"
                state="saving"
              />
              <MatchRow away="Court Jesters" group="B" home="Ace Ventura" state="saved" />
              <MatchRow away="Dig Dug" group="A" home="Block Party" state="team-conflict" />
              <MatchRow away="Libero Lions" group="B" home="Sand Bags" state="court-conflict" />
            </Round>

            <Round number={2}>
              <MatchRow away="Set Point" group="A" home="Net Gains" state="failed" />
              <MatchRow away="Libero Lions" group="B" home="Dink Floyd" state="no-courts" />
              <MatchRow
                away="Dig Dug"
                court="Court 2"
                group="A"
                home="Bump and Run"
                state="moving"
              />
              <MatchRow
                away="Sand Bags"
                court="Court 1"
                group="B"
                home="Pancake Patrol"
                state="completed"
                result="2–1"
              />
              <MatchRow
                away="Block Party"
                court="Court 2"
                group="A"
                home="Spike Lee"
                state="removing"
              />
              <MatchRow
                away="Court Jesters"
                court="Court 2"
                group="B"
                home="Ace Ventura"
                result="Ace Ventura"
                state="forfeit"
              />
            </Round>

            <FiveTeamExample />
            <ListStates />
          </div>
          <CourtAvailability />
        </div>
      </section>
    </main>
  );
}
