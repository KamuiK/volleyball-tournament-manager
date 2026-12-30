import { RowState } from "@/app/organizer/setup-ui";
import { StandingsShell } from "./view";

export default function StandingsLoading() {
  return <StandingsShell busy><RowState state="loading">Loading standings…</RowState></StandingsShell>;
}
