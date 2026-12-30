"use client";

import { InlineMessage } from "@/app/organizer/setup-ui";
import { BracketShell } from "./view";

export default function BracketError() {
  return <BracketShell><InlineMessage tone="danger">The bracket could not be loaded. Reload this page to try again.</InlineMessage></BracketShell>;
}
