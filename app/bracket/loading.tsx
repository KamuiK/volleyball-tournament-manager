import { RowState } from "@/app/organizer/setup-ui";
import { BracketShell } from "./view";

export default function BracketLoading() {
  return <BracketShell busy><RowState state="loading">Loading bracket…</RowState></BracketShell>;
}
