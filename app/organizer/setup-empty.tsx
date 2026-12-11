"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createTournamentAction } from "@/app/organizer/actions";
import { signOutOrganizer } from "@/app/login/actions";
import { Button, IconButton, InlineMessage, UiIcon } from "@/app/organizer/setup-ui";

export function SetupEmpty({ recovering = false }: { recovering?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  function create() {
    startTransition(async () => {
      try {
        const result = await createTournamentAction();
        setMessage(result.message ?? (result.ok ? "Tournament created." : "The tournament could not be created."));
        if (result.ok) router.refresh();
      } catch {
        setMessage("The tournament could not be created. Try again.");
      }
    });
  }

  return <main className="setup-main"><div className="setup-shell">
    <div className="topbar"><div className="brand-mark" aria-hidden="true">VM</div><div className="brand-copy"><strong>Volleyball Tournament Manager</strong><span>Organizer</span></div><form action={signOutOrganizer} className="setup-signout"><IconButton label="Sign out" tooltip="Sign out" type="submit"><UiIcon name="logout" /></IconButton></form></div>
    <section aria-labelledby="organizer-heading" className="setup-empty-content">
      <p className="page-head__eyebrow">Tournament setup</p>
      <h1 id="organizer-heading">{recovering ? "Finish tournament setup" : "No current tournament"}</h1>
      <p>{recovering ? "Complete the fixed groups for the current tournament before setting up teams and courts." : "Create the current tournament to begin team, group, and court setup."}</p>
      {message && <InlineMessage tone={message.includes("could not") ? "danger" : "success"}>{message}</InlineMessage>}
      <Button variant="primary" type="button" onClick={create} disabled={pending}>{pending ? "Saving…" : recovering ? "Complete tournament setup" : "Create tournament"}</Button>
    </section>
  </div></main>;
}
