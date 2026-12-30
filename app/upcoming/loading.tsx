import { RowState } from "@/app/organizer/setup-ui";
import { UpcomingShell } from "./view";

export default function UpcomingGamesLoading() {
  return <UpcomingShell busy><RowState state="loading">Loading games…</RowState></UpcomingShell>;
}
