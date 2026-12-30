"use client";

import { InlineMessage } from "@/app/organizer/setup-ui";
import { StandingsShell } from "./view";

export default function StandingsError() {
  return <StandingsShell><InlineMessage tone="danger">Standings could not be loaded. Reload this page to try again.</InlineMessage></StandingsShell>;
}
