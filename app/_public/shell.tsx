import Link from "next/link";
import type { ReactNode } from "react";
import { RowState } from "@/app/organizer/setup-ui";
import { publicSections, type PublicSection } from "@/src/tournament/public-sections";
import { stageLabels } from "@/src/tournament/stage-labels";
import styles from "./public.module.css";

export const pageHeadingId = "page-heading";

/** Read-only page frame with the same navigation on every public page. */
export function PublicShell({ section, tournament, status, busy, children }: {
  section: PublicSection;
  tournament?: { name: string; stage: keyof typeof stageLabels } | null;
  status?: ReactNode;
  busy?: boolean;
  children: ReactNode;
}) {
  const { title, description } = publicSections[section];
  return <main className="setup-main" aria-busy={busy}><div className="setup-shell">
    <div className="topbar">
      <div className="brand-mark" aria-hidden="true">VM</div>
      <div className={`brand-copy ${styles.tournament}`}><strong>{tournament?.name ?? "Tournament"}</strong>{tournament && <span>{stageLabels[tournament.stage]}</span>}</div>
    </div>
    <nav className={styles.nav} aria-label="Tournament pages">
      {Object.entries(publicSections).map(([key, { href, label }]) => <Link key={key} href={href} aria-current={key === section ? "page" : undefined}>{label}</Link>)}
    </nav>
    <header className="page-head"><div><h1 id={pageHeadingId} tabIndex={-1}>{title}</h1><p>{description}</p></div></header>
    <div className={styles.content}>{status}{children}</div>
  </div></main>;
}

export function PublicLoading({ section }: { section: PublicSection }) {
  return <PublicShell section={section} busy><RowState state="loading">Loading…</RowState></PublicShell>;
}
