import type { ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";

export function UiIcon({ name, size = 18 }: { name: "court" | "lock" | "trash" | "check" | "alert" | "chevron" | "plus" | "spinner" | "logout"; size?: number }) {
  const paths = {
    court: <><path d="M3 5h18v14H3z" /><path d="M12 5v14M3 12h18" /></>,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6" /><path d="M10 11v6m4-6v6" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    alert: <><path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4m0 4h.01" /></>,
    chevron: <path d="m7 10 5 5 5-5" />,
    plus: <path d="M12 5v14M5 12h14" />,
    spinner: <path d="M20 12a8 8 0 1 1-2.34-5.66" />,
    logout: <><path d="M10 17l5-5-5-5" /><path d="M15 12H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>
  };
  return <svg aria-hidden="true" className="ui-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export function Button({ variant = "secondary", className = "", children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "tertiary" | "danger" | "small" | "full" }) {
  return <button className={`button button--${variant} ${className}`.trim()} {...props}>{children}</button>;
}

export function LinkButton({ href, children }: { href: string; children: ReactNode }) {
  return <Link className="button button--secondary button-link" href={href}>{children}</Link>;
}

export function IconButton({ label, tooltip, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tooltip: string; children: ReactNode }) {
  return <button className="icon-button has-tooltip" type="button" aria-label={label} data-tooltip={tooltip} {...props}>{children}</button>;
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "group-a" | "group-b" | "success" | "warning" | "danger" | "locked"; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

export function RowState({ state, children }: { state: "saving" | "saved" | "failed" | "loading" | "locked"; children: ReactNode }) {
  const icon = state === "saving" || state === "loading" ? "spinner" : state === "failed" ? "alert" : state === "locked" ? "lock" : "check";
  return <span className={`row-state row-state--${state}`} role={state === "failed" ? undefined : "status"}><UiIcon name={icon} size={15} />{children}</span>;
}

export function InlineMessage({ tone = "neutral", children, id }: { tone?: "neutral" | "danger" | "success" | "locked"; children: ReactNode; id?: string }) {
  const icon = tone === "danger" ? "alert" : tone === "success" ? "check" : tone === "locked" ? "lock" : "alert";
  return <p id={id} className={`inline-message inline-message--${tone}`} role={tone === "danger" ? "alert" : "status"}><UiIcon name={icon} />{children}</p>;
}

export function InlineConfirm({ title, consequence, onCancel, onConfirm }: { title: string; consequence: string; onCancel: () => void; onConfirm: () => void }) {
  return <div className="inline-confirm" role="group" aria-label={`Confirm ${title}`}>
    <p>{consequence}</p>
    <div><Button onClick={onCancel}>Cancel</Button><Button variant="danger" onClick={onConfirm}>Confirm</Button></div>
  </div>;
}

export function FormField({ id, label, helper, error, className = "", children }: { id: string; label: string; helper?: string; error?: string; className?: string; children: ReactNode }) {
  return <div className={`field ${className}`.trim()}>
    <label htmlFor={id}>{label}</label>
    {children}
    {helper && <small>{helper}</small>}
    {error && <InlineMessage tone="danger">{error}</InlineMessage>}
  </div>;
}

export function ReadinessPanel({
  title,
  description,
  items,
  blockers,
  started,
  pendingWrites,
  dirtyNameDrafts,
  startPending,
  startSubmitted,
  confirmStart,
  startError,
  startSuccess,
  onStart,
  onCancelStart,
  onConfirmStart
}: {
  title: string;
  description: string;
  items: { label: string; ok: boolean }[];
  blockers: string[];
  started: boolean;
  pendingWrites: boolean;
  dirtyNameDrafts: boolean;
  startPending: boolean;
  startSubmitted: boolean;
  confirmStart: boolean;
  startError?: string;
  startSuccess?: string;
  onStart: () => void;
  onCancelStart: () => void;
  onConfirmStart: () => void;
}) {
  const allChangesSaved = !pendingWrites && !dirtyNameDrafts;
  const positiveMark = started || (blockers.length === 0 && allChangesSaved);
  return <aside className="readiness-panel" aria-labelledby="readiness-heading">
    <div className="readiness-panel__title"><span className={`ready-mark ${positiveMark ? "ready-mark--success" : "ready-mark--warning"}`}><UiIcon name={positiveMark ? "check" : "alert"} /></span><div><h2 id="readiness-heading">{title}</h2><p>{description}</p></div></div>
    <ul className="check-list">{items.map((item) => <li key={item.label}><span className={item.ok ? "check-list__ok" : "check-list__blocked"}><UiIcon name={item.ok ? "check" : "alert"} size={16} /></span><span><strong>{item.label}</strong><small>{item.ok ? "Complete" : "Required before start"}</small></span></li>)}</ul>
    {blockers.length > 0 && !started && <ul className="readiness-blockers" aria-label="Start group stage blockers">{blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul>}
    <div className="start-area">
      {started ? <><h3>Group stage is underway</h3><p>Team names and group assignments are read-only.</p><LinkButton href="/organizer/group-matches">View group matches</LinkButton></> : <><h3>Start group stage</h3><p>This creates group matches and locks team names and group assignments.</p>
        {pendingWrites && <InlineMessage id="start-writes-pending">Wait for setup changes to finish saving before starting.</InlineMessage>}
        {dirtyNameDrafts && <InlineMessage id="start-dirty-names">Save or discard team and court name edits before starting the group stage.</InlineMessage>}
        <Button variant="primary" className="button--full" type="button" disabled={blockers.length > 0 || !allChangesSaved || startPending || startSubmitted} onClick={onStart}>{startPending ? "Starting…" : "Start group stage"}</Button>
        {confirmStart && <InlineConfirm title="Start group stage" consequence="Start the group stage now? Team names and group assignments will be locked." onCancel={onCancelStart} onConfirm={onConfirmStart} />}
        {startError && <InlineMessage tone="danger">{startError}</InlineMessage>}
        {startSuccess && <InlineMessage tone="success">{startSuccess}</InlineMessage>}
      </>}
    </div>
  </aside>;
}
