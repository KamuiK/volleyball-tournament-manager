"use client";

import { InlineMessage } from "@/app/organizer/setup-ui";
import { UpcomingShell } from "./view";

export default function UpcomingGamesError() {
  return <UpcomingShell><InlineMessage tone="danger">Upcoming games could not be loaded. Reload this page to try again.</InlineMessage></UpcomingShell>;
}
